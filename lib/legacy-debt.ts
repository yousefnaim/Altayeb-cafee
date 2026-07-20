import type { Sale, SaleItem } from "./types";

/** معرّف ثابت للبند الاصطناعي — ليس FK، مخزّن في jsonb فقط */
export const LEGACY_DEBT_PRODUCT_ID = "legacy-debt";

export const LEGACY_DEBT_ITEM_NAME = "دين قديم";

/** هل الفاتورة دين قديم مُدخَل يدوياً (بند واحد اصطناعي)؟ */
export function isLegacyDebtSale(sale: Sale): boolean {
  return (
    sale.items.length === 1 &&
    sale.items[0].productId === LEGACY_DEBT_PRODUCT_ID
  );
}

/** بناء بند «دين قديم» بمبلغ محدد */
export function buildLegacyDebtItem(amount: number): SaleItem {
  const value = +amount.toFixed(2);
  return {
    productId: LEGACY_DEBT_PRODUCT_ID,
    name: LEGACY_DEBT_ITEM_NAME,
    price: value,
    quantity: 1,
    subtotal: value,
  };
}
