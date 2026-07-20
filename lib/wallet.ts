import type { Deposit, Sale } from "./types";

/**
 * منطق رصيد الزبون المدفوع مسبقاً (wallet).
 *
 * المبدأ: الشحنة أمانة (مش إيراد). البيع المسحوب من الرصيد فيه إيراد كامل،
 * بس جزء منه (walletPaid) مغطّى من الرصيد. الرصيد محسوب دائماً — مش مخزّن:
 *   balance = مجموع الشحنات − مجموع walletPaid بفواتير الزبون.
 */

/** المبلغ المسحوب من الرصيد لهاي الفاتورة (٠ للبيوع العادية أو القديمة) */
export function walletPaidOf(sale: Sale): number {
  return sale.walletPaid ?? 0;
}

/** المبلغ المسدّد نقداً (كاش/بال باي/…) على فاتورة دين */
export function cashPaidOf(sale: Sale): number {
  return sale.cashPaid ?? 0;
}

/** الدين المطلوب فعلياً لفاتورة = الباقي بعد الرصيد والتسديد النقدي (٠ لو مش دين) */
export function owedRemainder(sale: Sale): number {
  if (sale.paymentStatus !== "debt") return 0;
  return +(
    sale.total -
    walletPaidOf(sale) -
    cashPaidOf(sale)
  ).toFixed(2);
}

/** المحصّل من فاتورة = الكل ناقص الدين المتبقّي (يشمل المسحوب من الرصيد + الكاش) */
export function saleCollected(sale: Sale): number {
  return +(sale.total - owedRemainder(sale)).toFixed(2);
}

/**
 * حساب رصيد كل زبون من الشحنات والمبيعات.
 * يرجّع Map<customerId, balance>. القيم ممكن تطلع سالبة نظرياً لكن السيرفر
 * بيحسب walletPaid = min(balance, total) وقت البيع فما بينزل تحت صفر عملياً.
 */
export function computeBalances(
  deposits: Deposit[],
  sales: Sale[]
): Map<string, number> {
  const map = new Map<string, number>();

  for (const d of deposits) {
    if (!d.customerId) continue;
    map.set(d.customerId, +((map.get(d.customerId) ?? 0) + d.amount).toFixed(2));
  }

  for (const s of sales) {
    const wp = walletPaidOf(s);
    if (wp <= 0 || !s.customerId) continue;
    map.set(s.customerId, +((map.get(s.customerId) ?? 0) - wp).toFixed(2));
  }

  return map;
}

/** الرصيد الحالي لزبون واحد */
export function balanceOf(
  customerId: string,
  deposits: Deposit[],
  sales: Sale[]
): number {
  return computeBalances(deposits, sales).get(customerId) ?? 0;
}
