import type { PaymentMethod } from "./types";

/**
 * طرق الدفع النقدي (وسيلة الدفع، مش حالة الدفع).
 * مصدر واحد للحقيقة — يُستهلك في البيع، تفاصيل الفاتورة، والإحصائيات.
 *   • cash   → كاش (أيقونة Banknote، بلا شعار)
 *   • palpay → بال باي  (شعار /palpay.png)
 *   • jawwal → جوال باي (شعار /jawwalpay.png)
 *   • bop    → بنك فلسطين (شعار /bop.png)
 */
export interface PaymentMethodMeta {
  value: PaymentMethod;
  label: string;
  logo: string | null; // مسار الشعار في public (null = كاش، أيقونة بدل صورة)
  color: string; // لون البراند — للكروت والرسوم
}

export const PAYMENT_METHODS: readonly PaymentMethodMeta[] = [
  { value: "cash", label: "كاش", logo: "/cash.png", color: "#0f766e" },
  { value: "palpay", label: "بال باي", logo: "/palpay.png", color: "#5b2a86" },
  { value: "jawwal", label: "جوال باي", logo: "/jawwalpay.png", color: "#7cbb1e" },
  { value: "bop", label: "بنك فلسطين", logo: "/bop.png", color: "#a3006b" },
] as const;

const METHOD_MAP = new Map<string, PaymentMethodMeta>(
  PAYMENT_METHODS.map((m) => [m.value, m])
);

/** بيانات طريقة الدفع أو undefined لو غير معروفة/فاضية */
export function paymentMethodMeta(
  m?: string | null
): PaymentMethodMeta | undefined {
  return m ? METHOD_MAP.get(m) : undefined;
}

/** التسمية العربية لطريقة الدفع ('' لو فاضية) */
export function paymentMethodLabel(m?: string | null): string {
  return paymentMethodMeta(m)?.label ?? "";
}
