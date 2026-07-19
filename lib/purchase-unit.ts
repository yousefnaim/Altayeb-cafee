import type { PurchaseUnit } from "./types";

/**
 * وحدات عدّ الوارد — قطعة / صندوق / كرتونة.
 * `single` للعرض بالسيليكت، والباقي لصياغة عربية طبيعية حسب العدد.
 */
interface UnitForms {
  value: PurchaseUnit;
  single: string; // مفرد: صندوق
  dual: string; // مثنى: صندوقين
  plural: string; // جمع (٣–١٠): صناديق
}

export const PURCHASE_UNITS: readonly UnitForms[] = [
  { value: "piece", single: "قطعة", dual: "قطعتين", plural: "قطع" },
  { value: "box", single: "صندوق", dual: "صندوقين", plural: "صناديق" },
  { value: "carton", single: "كرتونة", dual: "كرتونتين", plural: "كراتين" },
] as const;

const UNIT_MAP = new Map<string, UnitForms>(
  PURCHASE_UNITS.map((u) => [u.value, u])
);

/** اسم الوحدة المفرد (للسيليكت والعناوين) */
export function purchaseUnitLabel(unit?: string | null): string {
  return UNIT_MAP.get(unit ?? "piece")?.single ?? "قطعة";
}

/**
 * صياغة الكمية + الوحدة بعربية طبيعية:
 *   ١ → صندوق، ٢ → صندوقين، ٣–١٠ → «٤ صناديق»، ١١+ → «١٢ صندوق»
 */
export function formatUnitQty(quantity: number, unit?: string | null): string {
  const u = UNIT_MAP.get(unit ?? "piece") ?? UNIT_MAP.get("piece")!;
  const n = Math.abs(quantity);
  if (n === 1) return u.single;
  if (n === 2) return u.dual;
  if (n >= 3 && n <= 10) return `${quantity} ${u.plural}`;
  return `${quantity} ${u.single}`;
}
