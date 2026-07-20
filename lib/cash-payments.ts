import type { CashPayment, PaymentMethod, Sale } from "./types";
import { saleCollected, walletPaidOf } from "./wallet";

import { paymentMethodLabel } from "./payment-method";

type MethodStat = { count: number; total: number };
type MethodStats = Record<PaymentMethod, MethodStat>;

/** دفعة نقدية (أو بال باي/…) — جزء من تسديد فاتورة دين */
export function normalizeCashPayments(raw: unknown): CashPayment[] {
  if (!Array.isArray(raw)) return [];
  const out: CashPayment[] = [];
  for (const row of raw) {
    if (!row || typeof row !== "object") continue;
    const r = row as Record<string, unknown>;
    const amount = Number(r.amount);
    const method = r.method;
    const paidAt = r.paidAt;
    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      typeof method !== "string" ||
      typeof paidAt !== "string"
    ) {
      continue;
    }
    if (!["cash", "palpay", "jawwal", "bop"].includes(method)) continue;
    out.push({
      amount: +amount.toFixed(2),
      method: method as PaymentMethod,
      paidAt,
    });
  }
  return out;
}

/** إضافة دفعة جديدة لسجل الفاتورة */
export function appendCashPayment(
  existing: CashPayment[] | undefined,
  amount: number,
  method: PaymentMethod,
  paidAt: string
): CashPayment[] {
  return [
    ...(existing ?? []),
    { amount: +amount.toFixed(2), method, paidAt },
  ];
}

/** وسيلة الدفع الوحيدة — فقط لو دفعة واحدة (للتوافق مع العرض القديم) */
export function singlePaymentMethod(
  sale: Sale
): PaymentMethod | null | undefined {
  const payments = sale.cashPayments ?? [];
  if (payments.length === 1) return payments[0].method;
  if (payments.length > 1) return null;
  return sale.paymentMethod;
}

/** نص طرق الدفع للعرض/التصدير */
export function salePaymentMethodsLabel(sale: Sale): string {
  const payments = sale.cashPayments ?? [];
  if (payments.length > 1) {
    return payments
      .map((p) => `${paymentMethodLabel(p.method)} ${p.amount.toFixed(2)}`)
      .join("، ");
  }
  if (payments.length === 1) {
    return paymentMethodLabel(payments[0].method);
  }
  return paymentMethodLabel(sale.paymentMethod) || "—";
}

/** توزيع المحصّل النقدي على طرق الدفع — للإحصائيات */
export function addSaleCashToMethodStats(
  sale: Sale,
  byMethod: MethodStats
): void {
  const payments = sale.cashPayments ?? [];
  if (payments.length > 0) {
    for (const p of payments) {
      byMethod[p.method].count += 1;
      byMethod[p.method].total = +(
        byMethod[p.method].total + p.amount
      ).toFixed(2);
    }
    return;
  }
  const cashPaid = +(saleCollected(sale) - walletPaidOf(sale)).toFixed(2);
  if (sale.paymentMethod && cashPaid > 0) {
    byMethod[sale.paymentMethod].count += 1;
    byMethod[sale.paymentMethod].total = +(
      byMethod[sale.paymentMethod].total + cashPaid
    ).toFixed(2);
  }
}
