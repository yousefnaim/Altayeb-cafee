import { isAuthed, unauthorized } from "@/lib/api-auth";
import { pagedResult, readPageParams } from "@/lib/pagination";
import { dateRangeBounds } from "@/lib/sales-filters";
import { getSupabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

interface CustomerSummaryRow {
  customerId: string;
  customerName: string;
  totalSpent: number;
  totalPaid: number;
  outstandingDebt: number;
  balance: number;
  salesCount: number;
  lastDate: string | null;
}

interface SummaryResult {
  items: CustomerSummaryRow[];
  total: number;
  grandTotal: number;
  grandHeldBalance: number;
}

/**
 * دليل الزبائن — أرقام المبيعات مفلترة بالفترة، والرصيد قيمة حالية.
 * يبدأ من مجموعة الزبائن نفسها فبيظهر كل زبون حتى لو ما إلو فواتير.
 * يُنفّذ داخل دالة SQL (customer_summary) لدقّة وأداء أفضل.
 */
export async function GET(req: Request) {
  if (!(await isAuthed())) return unauthorized();
  const supabase = getSupabase();
  const { searchParams } = new URL(req.url);
  const pp = readPageParams(searchParams, 15);

  const q = searchParams.get("q")?.trim() || null;
  const { start, end } = dateRangeBounds(searchParams.get("range"));

  const { data, error } = await supabase.rpc("customer_summary", {
    p_q: q,
    p_start: start ?? null,
    p_end: end ?? null,
    p_skip: pp.skip,
    p_limit: pp.limit,
  });
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });

  const result = (data ?? {
    items: [],
    total: 0,
    grandTotal: 0,
    grandHeldBalance: 0,
  }) as SummaryResult;

  return NextResponse.json({
    ...pagedResult(result.items, result.total, pp),
    grandTotal: result.grandTotal,
    grandHeldBalance: result.grandHeldBalance,
  });
}
