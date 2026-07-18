/**
 * مسح كل بيانات التطبيق من Supabase (فئات، منتجات، مواد، زبائن، شحنات، مبيعات، وارد).
 * التشغيل: npm run clear-data
 */
import { loadEnvConfig } from "@next/env";
loadEnvConfig(process.cwd());

import { getSupabase } from "../lib/supabase";

// الترتيب مهم بسبب المفاتيح الأجنبية: احذف الأبناء قبل الآباء
const TABLES = [
  "purchases",
  "sales",
  "deposits",
  "products",
  "materials",
  "customers",
  "categories",
] as const;

async function run() {
  const supabase = getSupabase();

  for (const table of TABLES) {
    // شرط دائم الصحة يحذف كل الصفوف (Supabase يمنع DELETE بدون شرط)
    const { error } = await supabase
      .from(table)
      .delete()
      .not("id", "is", null);
    if (error) throw new Error(`${table}: ${error.message}`);
    console.log(`🗑️  تم مسح جدول ${table}`);
  }

  console.log("✅ تم مسح كل البيانات");
}

run().catch((e) => {
  console.error("❌ فشل المسح:", e instanceof Error ? e.message : e);
  process.exit(1);
});
