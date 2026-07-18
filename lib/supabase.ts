import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * عميل Supabase للسيرفر فقط — يستخدم مفتاح service_role (صلاحية كاملة).
 * ⚠️ لا تستورد هذا الملف في كود المتصفح إطلاقاً.
 *
 * يُنشأ بشكل كسول (lazy) ويُخزّن في global لتفادي إعادة الإنشاء مع hot reload،
 * ويرمي رسالة عربية واضحة لو متغيّرات البيئة ناقصة (زي سلوك connectDB القديم).
 */
const g = globalThis as unknown as { _supabase?: SupabaseClient };

export function getSupabase(): SupabaseClient {
  if (g._supabase) return g._supabase;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY غير معرّفين — ضعهما في ملف .env.local (من Supabase → Project Settings → API)"
    );
  }

  g._supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return g._supabase;
}

/** يقبل أي مُنشئ استعلام يدعم .range() ويرجّع { data, error } */
interface Rangeable {
  range(
    from: number,
    to: number
  ): PromiseLike<{ data: unknown[] | null; error: { message: string } | null }>;
}

/**
 * يجلب كل الصفوف المطابقة عبر ترقيم داخلي بـ .range() — لأن supabase-js
 * بيحدّ كل طلب بـ 1000 صف افتراضياً. يمرّر دالة تبني استعلاماً جديداً كل صفحة
 * (مهم: نفس الفلترة/الترتيب، بدون .range مسبق).
 */
export async function selectAll<T>(
  makeQuery: () => Rangeable,
  pageSize = 1000
): Promise<T[]> {
  const rows: T[] = [];
  let from = 0;
  for (;;) {
    const { data, error } = await makeQuery().range(from, from + pageSize - 1);
    if (error) throw new Error(error.message ?? "فشل جلب البيانات");
    const batch = (data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}
