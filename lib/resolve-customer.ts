import { getSupabase } from "./supabase";
import { customerNameKey, normalizeCustomerName } from "./customer-name";

/**
 * إيجاد زبون بالاسم أو إنشاؤه — يضمن تفريد الزبون (مدفوع أو دين).
 * يرجّع معرّف الزبون، أو undefined لو الاسم فاضي.
 *
 * الترتيب:
 * 1) بحث بمفتاح التفريد nameKey.
 * 2) إنشاء زبون جديد، مع معالجة سباق الإنشاء (خطأ تفرّد 23505).
 */
export async function resolveCustomer(
  rawName: string | undefined | null
): Promise<string | undefined> {
  const name = normalizeCustomerName(rawName ?? "");
  if (!name) return undefined;
  const nameKey = customerNameKey(name);
  const supabase = getSupabase();

  const { data: existing } = await supabase
    .from("customers")
    .select("id")
    .eq("nameKey", nameKey)
    .maybeSingle();
  if (existing) return existing.id as string;

  const { data: created, error } = await supabase
    .from("customers")
    .insert({ name, nameKey })
    .select("id")
    .single();

  if (error) {
    // سباق إنشاء متزامن — زبون بنفس المفتاح انعمل بنفس اللحظة (unique_violation)
    if (error.code === "23505") {
      const { data: raced } = await supabase
        .from("customers")
        .select("id")
        .eq("nameKey", nameKey)
        .maybeSingle();
      if (raced) return raced.id as string;
    }
    throw new Error(error.message);
  }
  return created.id as string;
}
