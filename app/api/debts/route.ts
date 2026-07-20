import { isAuthed, unauthorized } from "@/lib/api-auth";
import { normalizeCustomerName } from "@/lib/customer-name";
import { buildLegacyDebtItem } from "@/lib/legacy-debt";
import { resolveCustomer } from "@/lib/resolve-customer";
import { getSupabase } from "@/lib/supabase";
import { legacyDebtInput } from "@/lib/validation";
import { NextResponse } from "next/server";

/** إضافة دين قديم — يُسجّل كفاتورة debt ببند اصطناعي «دين قديم» */
export async function POST(req: Request) {
  if (!(await isAuthed())) return unauthorized();

  const body = await req.json().catch(() => ({}));
  const parsed = legacyDebtInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "بيانات غير صحيحة" },
      { status: 400 }
    );
  }

  const { customerName, note } = parsed.data;
  const amount = +parsed.data.amount.toFixed(2);
  const trimmedName = normalizeCustomerName(customerName);
  const customerId = await resolveCustomer(trimmedName);

  const item = buildLegacyDebtItem(amount);
  const supabase = getSupabase();

  const { data: sale, error } = await supabase
    .from("sales")
    .insert({
      items: [item],
      total: amount,
      walletPaid: 0,
      cashPaid: 0,
      cashPayments: [],
      paymentStatus: "debt",
      paymentMethod: null,
      customerId: customerId ?? null,
      customerName: trimmedName,
      note: note?.trim() || null,
      paidAt: null,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ message: error.message }, { status: 500 });
  }

  return NextResponse.json(sale, { status: 201 });
}
