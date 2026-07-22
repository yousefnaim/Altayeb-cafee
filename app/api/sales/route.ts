import { isAuthed, unauthorized } from "@/lib/api-auth";
import { normalizeCustomerName } from "@/lib/customer-name";
import { pagedResult, readPageParams } from "@/lib/pagination";
import { resolveCustomer } from "@/lib/resolve-customer";
import { parseSalesFilters } from "@/lib/sales-filters";
import { buildSaleItems } from "@/lib/sale-items";
import { getSupabase } from "@/lib/supabase";
import type { Sale } from "@/lib/types";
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

/**
 * حدود منطقية لـ createdAt الجاي من العميل:
 * لا نقبل مستقبل أبعد من ٥ دقائق، ولا ماضٍ أبعد من ٧ أيام.
 * لو خارج النطاق نستخدم now() بلا رفض — أهم من دقة الوقت أن لا نضيّع فاتورة.
 */
function sanitizeClientCreatedAt(iso?: string): string | undefined {
  if (!iso) return undefined;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return undefined;
  const now = Date.now();
  const FIVE_MIN = 5 * 60 * 1000;
  const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
  if (t > now + FIVE_MIN || t < now - SEVEN_DAYS) return undefined;
  return new Date(t).toISOString();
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
    // الفلترة بوسيلة الدفع تشمل الحالتين: بيع اندفع مباشرة بالوسيلة،
    // أو فاتورة دين اتسدّدت لاحقاً فيها (مسجّلة في cashPayments).
    if (f.method) {
      q = q.or(
        `paymentMethod.eq.${f.method},cashPayments.cs.[{"method":"${f.method}"}]`
      );
    }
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
        p_method: f.method ?? null,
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
  const {
    items,
    paymentStatus,
    paymentMethod,
    useWallet,
    customerName,
    note,
    id: clientId,
    createdAt: clientCreatedAt,
    offline,
  } = parsed.data;

  // الأوفلاين ما بيدعم السحب من الرصيد (الرصيد بيتحرك مع الوقت)
  if (offline && useWallet) {
    return NextResponse.json(
      { message: "الدفع من الرصيد غير متاح للفواتير الأوفلاين" },
      { status: 400 }
    );
  }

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

  // بناء البنود — أونلاين: أسعار من DB. أوفلاين: نثق بأسعار العميل (دفع فعلاً).
  const built = await buildSaleItems(supabase, items, { offline: !!offline });
  if (!built.ok) {
    return NextResponse.json({ message: built.message }, { status: 400 });
  }
  const { items: saleItems, total } = built;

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

  // وقت البيع — للأوفلاين نثق بساعة الجهاز ضمن نطاق منطقي؛ غير هيك default now()
  const safeCreatedAt = sanitizeClientCreatedAt(clientCreatedAt);
  const insertedCreatedAt = safeCreatedAt ?? new Date().toISOString();
  const syncedAt = offline ? new Date().toISOString() : null;

  // upsert مع onConflict:id — إعادة إرسال نفس الـ id (لو الرد ضاع) بترجع الصف الأصلي
  const row = {
    ...(clientId ? { id: clientId } : {}),
    items: saleItems,
    total,
    walletPaid,
    paymentStatus: finalStatus,
    paymentMethod: finalMethod,
    customerId: customerId ?? null,
    customerName: trimmedName ?? null,
    note: note?.trim() || null,
    paidAt: finalStatus === "paid" ? insertedCreatedAt : null,
    createdAt: insertedCreatedAt,
    syncedAt,
  };

  const { data: sale, error } = await supabase
    .from("sales")
    .upsert(row, { onConflict: "id", ignoreDuplicates: true })
    .select()
    .maybeSingle();

  if (error) return NextResponse.json({ message: error.message }, { status: 500 });

  // الـ upsert مع ignoreDuplicates بيرجع null لو الـ id موجود مسبقاً
  // بهالحالة نجيب الصف الأصلي ونرجعه — العميل ما بيحس بفرق (idempotent)
  if (!sale && clientId) {
    const { data: existing, error: getErr } = await supabase
      .from("sales")
      .select("*")
      .eq("id", clientId)
      .single();
    if (getErr) return NextResponse.json({ message: getErr.message }, { status: 500 });
    return NextResponse.json(existing, { status: 200 });
  }

  return NextResponse.json(sale, { status: 201 });
}
