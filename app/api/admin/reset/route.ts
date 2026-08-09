import { isAuthed, unauthorized } from "@/lib/api-auth";
import { RESET_CONFIRM_PHRASE } from "@/lib/config";
import { getSupabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

/**
 * تصفير بيانات التشغيل — يمسح المبيعات والديون والزبائن والشحنات والوارد
 * والمواد، وبيبقّي الفئات والمنتجات (كتالوج المحل).
 * الترتيب مهم بسبب المفاتيح الأجنبية: الأبناء قبل الآباء.
 */
const TABLES = [
  "purchases",
  "sales",
  "deposits",
  "materials",
  "customers",
] as const;

/** كل الجداول اللي بنعرض عدّها قبل الحذف (فيها المحفوظة كمان) */
const KEPT = ["categories", "products"] as const;

/** عدّ الصفوف الحالية — تعرضها الواجهة قبل ما يأكّد المستخدم */
export async function GET() {
  if (!(await isAuthed())) return unauthorized();
  const supabase = getSupabase();

  const counts: Record<string, number> = {};
  for (const table of [...KEPT, ...TABLES]) {
    const { count, error } = await supabase
      .from(table)
      .select("id", { count: "exact", head: true });
    if (error) {
      return NextResponse.json({ message: error.message }, { status: 500 });
    }
    counts[table] = count ?? 0;
  }

  return NextResponse.json(counts);
}

export async function POST(req: Request) {
  if (!(await isAuthed())) return unauthorized();

  const body = await req.json().catch(() => ({}));
  if (body?.confirm !== RESET_CONFIRM_PHRASE) {
    return NextResponse.json(
      { message: `اكتب "${RESET_CONFIRM_PHRASE}" للتأكيد` },
      { status: 400 }
    );
  }

  const supabase = getSupabase();
  const deleted: Record<string, number> = {};

  for (const table of TABLES) {
    // شرط دائم الصحة يحذف كل الصفوف (Supabase يمنع DELETE بدون شرط)
    const { count, error } = await supabase
      .from(table)
      .delete({ count: "exact" })
      .not("id", "is", null);
    if (error) {
      return NextResponse.json(
        { message: `تعذّر مسح ${table}: ${error.message}` },
        { status: 500 }
      );
    }
    deleted[table] = count ?? 0;
  }

  return NextResponse.json({ ok: true, deleted });
}
