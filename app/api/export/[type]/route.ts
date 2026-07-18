import { isAuthed, unauthorized } from "@/lib/api-auth";
import {
  buildCustomersWorkbook,
  buildDebtsWorkbook,
  buildProductsSoldWorkbook,
  buildPurchasesWorkbook,
  buildSalesWorkbook,
  buildStatsWorkbook,
} from "@/lib/excel-export";
import {
  dateRangeBounds,
  parsePurchasesFilters,
  parseSalesFilters,
  type SalesFilterValues,
} from "@/lib/sales-filters";
import { getSupabase, selectAll } from "@/lib/supabase";
import type { Category, Product, Purchase, Sale } from "@/lib/types";
import { escapeLike } from "@/lib/utils";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

const FILE_NAMES: Record<string, string> = {
  sales: "المبيعات",
  debts: "الديون",
  customers: "الزبائن",
  products: "المنتجات-المبيوعة",
  stats: "الإحصائيات",
  purchases: "الوارد",
};

/** يجلب كل المبيعات المطابقة للفلتر مرتبة بالأحدث (مع تخطّي حد 1000) */
function fetchSales(
  supabase: SupabaseClient,
  f: SalesFilterValues
): Promise<Sale[]> {
  return selectAll<Sale>(() => {
    let q = supabase.from("sales").select("*").order("createdAt", {
      ascending: false,
    });
    if (f.status) q = q.eq("paymentStatus", f.status);
    if (f.q) q = q.ilike("customerName", `%${escapeLike(f.q)}%`);
    if (f.customerId) q = q.eq("customerId", f.customerId);
    if (f.start) q = q.gte("createdAt", f.start);
    if (f.end) q = q.lte("createdAt", f.end);
    return q;
  });
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ type: string }> }
) {
  if (!(await isAuthed())) return unauthorized();
  const { type } = await params;
  if (!FILE_NAMES[type]) {
    return NextResponse.json({ message: "نوع غير معروف" }, { status: 400 });
  }

  const supabase = getSupabase();
  const { searchParams } = new URL(req.url);

  let buffer: Buffer;

  if (type === "sales") {
    // نفس فلاتر صفحة سجل المبيعات (الفترة/الحالة/البحث)
    const sales = await fetchSales(supabase, parseSalesFilters(searchParams));
    buffer = await buildSalesWorkbook(sales);
  } else if (type === "debts") {
    // الديون — نفس فلاتر صفحة الديون (فترة + بحث) مع فرض حالة الدين
    const f = parseSalesFilters(searchParams);
    f.status = "debt";
    const sales = await fetchSales(supabase, f);
    buffer = await buildDebtsWorkbook(sales);
  } else if (type === "purchases") {
    // الوارد — نفس فلتر الفترة في صفحة المخزن
    const f = parsePurchasesFilters(searchParams);
    const purchases = await selectAll<Purchase>(() => {
      let q = supabase.from("purchases").select("*").order("createdAt", {
        ascending: false,
      });
      if (f.start) q = q.gte("createdAt", f.start);
      if (f.end) q = q.lte("createdAt", f.end);
      return q;
    });
    buffer = await buildPurchasesWorkbook(purchases);
  } else {
    // customers / products / stats — فلترة بالفترة فقط
    const { start, end } = dateRangeBounds(searchParams.get("range"));
    const sales = await fetchSales(supabase, { start, end });
    if (type === "customers") {
      buffer = await buildCustomersWorkbook(sales);
    } else if (type === "products") {
      buffer = await buildProductsSoldWorkbook(sales);
    } else {
      const [products, categories] = await Promise.all([
        selectAll<Product>(() => supabase.from("products").select("*")),
        selectAll<Category>(() => supabase.from("categories").select("*")),
      ]);
      buffer = await buildStatsWorkbook(sales, products, categories);
    }
  }

  const stamp = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Amman",
  }).format(new Date());
  const filename = `${FILE_NAMES[type]}-${stamp}.xlsx`;

  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(
        filename
      )}`,
      "Cache-Control": "no-store",
    },
  });
}
