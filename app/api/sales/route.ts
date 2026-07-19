import { isAuthed, unauthorized } from "@/lib/api-auth";
import { normalizeCustomerName } from "@/lib/customer-name";
import { pagedResult, readPageParams } from "@/lib/pagination";
import { resolveCustomer } from "@/lib/resolve-customer";
import { parseSalesFilters } from "@/lib/sales-filters";
import { getSupabase } from "@/lib/supabase";
import type { Sale, SaleItem } from "@/lib/types";
import { escapeLike } from "@/lib/utils";
import { saleInput } from "@/lib/validation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

/** رصيد زبون حالياً من الـ view (مجموع شحناته − مجموع المسحوب من فواتيره) */
async function customerBalance(
  supabase: SupabaseClient,
  customerId: string
): Promise<number> {
  const { data } = await supabase
    .from("customer_balances")
    .select("balance")
    .eq("customerId", customerId)
    .maybeSingle();
  return +Number(data?.balance ?? 0).toFixed(2);
}

export async function GET(req: Request) {
  if (!(await isAuthed())) return unauthorized();
  const supabase = getSupabase();
  const { searchParams } = new URL(req.url);
  const f = parseSalesFilters(searchParams);

  // يبني استعلام مبيعات مفلتر (بدون ترتيب/حدود) — يُعاد بناؤه كل مرة
  const filtered = (
    select = "*",
    opts?: { count: "exact"; head?: boolean }
  ) => {
    let q = opts
      ? supabase.from("sales").select(select, opts)
      : supabase.from("sales").select(select);
    if (f.status) q = q.eq("paymentStatus", f.status);
    if (f.q) q = q.ilike("customerName", `%${escapeLike(f.q)}%`);
    if (f.customerId) q = q.eq("customerId", f.customerId);
    if (f.start) q = q.gte("createdAt", f.start);
    if (f.end) q = q.lte("createdAt", f.end);
    return q;
  };

  // ترقيم صفحات اختياري — يُفعّل فقط عند إرسال page (توافق خلفي مع باقي الصفحات)
  if (searchParams.has("page")) {
    const pp = readPageParams(searchParams);
    const [listRes, totalsRes] = await Promise.all([
      filtered("*", { count: "exact" })
        .order("createdAt", { ascending: false })
        .range(pp.skip, pp.skip + pp.limit - 1),
      supabase.rpc("sales_totals", {
        p_status: f.status ?? null,
        p_q: f.q ?? null,
        p_customer_id: f.customerId ?? null,
        p_start: f.start ?? null,
        p_end: f.end ?? null,
      }),
    ]);
    if (listRes.error)
      return NextResponse.json({ message: listRes.error.message }, { status: 500 });
    if (totalsRes.error)
      return NextResponse.json({ message: totalsRes.error.message }, { status: 500 });

    const items = (listRes.data ?? []) as unknown as Sale[];
    const total = listRes.count ?? 0;
    const agg = (totalsRes.data?.[0] ?? { totalSum: 0, totalPaid: 0 }) as {
      totalSum: number;
      totalPaid: number;
    };
    return NextResponse.json({
      ...pagedResult(items, total, pp),
      totalSum: +Number(agg.totalSum).toFixed(2),
      totalPaid: +Number(agg.totalPaid).toFixed(2),
    });
  }

  // القائمة الكاملة — مرتبة بالأحدث (تُستهلك في الـ store)
  const { data, error } = await filtered().order("createdAt", {
    ascending: false,
  });
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(req: Request) {
  if (!(await isAuthed())) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const parsed = saleInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "بيانات غير صحيحة" },
      { status: 400 }
    );
  }
  const { items, paymentStatus, paymentMethod, useWallet, customerName, note } =
    parsed.data;

  // الدين أو السحب من الرصيد لازم اسم زبون معروف
  if ((paymentStatus === "debt" || useWallet) && !customerName?.trim()) {
    return NextResponse.json(
      {
        message: useWallet
          ? "لازم اسم الزبون للسحب من الرصيد"
          : "لازم اسم الزبون للدين",
      },
      { status: 400 }
    );
  }

  const supabase = getSupabase();

  // بناء البنود بأسعار من الداتا بيز (ما نثق بأسعار العميل)
  const ids = items.map((i) => i.productId);
  const { data: products, error: prodErr } = await supabase
    .from("products")
    .select("id, name, price")
    .in("id", ids);
  if (prodErr)
    return NextResponse.json({ message: prodErr.message }, { status: 500 });
  const productMap = new Map((products ?? []).map((p) => [p.id as string, p]));

  const saleItems: SaleItem[] = [];
  for (const item of items) {
    const product = productMap.get(item.productId);
    if (!product) {
      return NextResponse.json(
        { message: "منتج غير موجود في الطلب" },
        { status: 400 }
      );
    }
    const subtotal = +(product.price * item.quantity).toFixed(2);
    saleItems.push({
      productId: product.id as string,
      name: product.name as string,
      price: product.price as number,
      quantity: item.quantity,
      subtotal,
    });
  }
  const total = +saleItems.reduce((s, i) => s + i.subtotal, 0).toFixed(2);

  // الزبون — يُربط لأي بيع فيه اسم (مدفوع أو دين)، ويُنشأ لو جديد
  const trimmedName = normalizeCustomerName(customerName ?? "") || undefined;
  const customerId = await resolveCustomer(trimmedName);

  // السحب من الرصيد يُحسب على السيرفر (لا نثق بالعميل) — بيمنع السحب الزائد
  let walletPaid = 0;
  if (useWallet && customerId) {
    const balance = await customerBalance(supabase, customerId);
    walletPaid = +Math.max(0, Math.min(balance, total)).toFixed(2);
  }
  const remainder = +(total - walletPaid).toFixed(2);
  // لو الرصيد غطّى الكل فالباقي «مدفوع»، وإلا حالة الباقي زي ما طلب العميل
  const finalStatus = remainder <= 0 ? "paid" : paymentStatus;
  // طريقة الدفع تنطبق فقط لو في تحصيل نقدي فعلي الآن (باقي مدفوع > ٠)
  const cashPaidNow = finalStatus === "paid" && remainder > 0;
  const finalMethod = cashPaidNow ? paymentMethod ?? "cash" : null;

  const { data: sale, error } = await supabase
    .from("sales")
    .insert({
      items: saleItems,
      total,
      walletPaid,
      paymentStatus: finalStatus,
      paymentMethod: finalMethod,
      customerId: customerId ?? null,
      customerName: trimmedName ?? null,
      note: note?.trim() || null,
      paidAt: finalStatus === "paid" ? new Date().toISOString() : null,
    })
    .select()
    .single();
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });

  return NextResponse.json(sale, { status: 201 });
}
