/** أدوات مشتركة لتطبيع أسماء الزبائن وتفريدها */

/** trim + دمج المسافات الداخلية المتكرّرة إلى مسافة واحدة */
export function normalizeCustomerName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** مفتاح التفريد — الاسم المطبّع بحروف صغيرة (يمنع تكرار نفس الزبون) */
export function customerNameKey(name: string): string {
  return normalizeCustomerName(name).toLowerCase();
}
