import { isAuthed, unauthorized } from "@/lib/api-auth";
import { appendCashPayment, normalizeCashPayments } from "@/lib/cash-payments";
import { getSupabase } from "@/lib/supabase";
import type { Sale } from "@/lib/types";
import { cashPaidOf, walletPaidOf } from "@/lib/wallet";
import { settleInput } from "@/lib/validation";
import { NextResponse } from "next/server";

function owedOf(sale: Sale): number {
  if (sale.paymentStatus !== "debt") return 0;
  return +(sale.total - walletPaidOf(sale) - cashPaidOf(sale)).toFixed(2);
}

function isFullyPaid(total: number, walletPaid: number, cashPaid: number): boolean {
  return walletPaid + cashPaid >= total - 0.001;
}

/** تسديد ديون زبون — كامل أو جزئي، FIFO على الفواتير الأقدم */
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthed())) return unauthorized();
  const { id } = await params;

  const body = await req.json().catch(() => ({}));
  if (body.amount === undefined || body.amount === null || body.amount === "") {
    return NextResponse.json(
      { message: "المبلغ مطلوب — حدّث الصفحة (Ctrl+Shift+R) وحاول مرة ثانية" },
      { status: 400 }
    );
  }
  const parsed = settleInput.safeParse(body);
  if (!parsed.success) {
    const msg =
      parsed.error.issues.find((i) => i.path[0] === "amount")?.message ??
      parsed.error.issues[0]?.message ??
      "بيانات غير صحيحة";
    return NextResponse.json({ message: msg }, { status: 400 });
  }

  const { paymentMethod } = parsed.data;
  const payAmount = +parsed.data.amount.toFixed(2);
  const supabase = getSupabase();

  const { data: customer } = await supabase
    .from("customers")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (!customer) {
    return NextResponse.json({ message: "الزبون غير موجود" }, { status: 404 });
  }

  const { data: debtSales, error: fetchErr } = await supabase
    .from("sales")
    .select("*")
    .eq("customerId", id)
    .eq("paymentStatus", "debt")
    .order("createdAt", { ascending: true });
  if (fetchErr) {
    return NextResponse.json({ message: fetchErr.message }, { status: 500 });
  }

  const sales = (debtSales ?? []) as Sale[];
  const totalOwed = +sales.reduce((s, sale) => s + owedOf(sale), 0).toFixed(2);

  if (totalOwed <= 0.001) {
    return NextResponse.json({ message: "ما في دين على هالزبون" }, { status: 400 });
  }
  if (payAmount > totalOwed + 0.001) {
    return NextResponse.json(
      {
        message: `المبلغ أكبر من الدين المتبقّي (${totalOwed.toFixed(2)})`,
      },
      { status: 400 }
    );
  }

  let remaining = payAmount;
  let modified = 0;
  const now = new Date().toISOString();

  for (const sale of sales) {
    if (remaining <= 0.001) break;

    const owed = owedOf(sale);
    if (owed <= 0.001) continue;

    const apply = +Math.min(remaining, owed).toFixed(2);
    const wp = walletPaidOf(sale);
    const cp = +(cashPaidOf(sale) + apply).toFixed(2);
    const fullyPaid = isFullyPaid(sale.total, wp, cp);
    const payments = appendCashPayment(
      normalizeCashPayments(sale.cashPayments),
      apply,
      paymentMethod,
      now
    );

    const { error } = await supabase
      .from("sales")
      .update({
        cashPaid: cp,
        cashPayments: payments,
        paymentStatus: fullyPaid ? "paid" : "debt",
        // وسيلة واحدة فقط للتوافق؛ التفاصيل الكاملة في cashPayments
        paymentMethod: fullyPaid && payments.length === 1 ? paymentMethod : null,
        paidAt: fullyPaid ? now : null,
      })
      .eq("id", sale.id);
    if (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }

    remaining = +(remaining - apply).toFixed(2);
    modified += 1;
  }

  const remainingDebt = +(totalOwed - payAmount).toFixed(2);

  return NextResponse.json({
    ok: true,
    applied: payAmount,
    remainingDebt,
    modified,
  });
}
