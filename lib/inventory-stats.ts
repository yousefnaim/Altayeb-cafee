import type {
  Material,
  Product,
  Purchase,
  PurchaseKind,
  PurchaseUnit,
  Sale,
} from "./types";

export interface InventoryItemRow {
  key: string;
  kind: PurchaseKind;
  name: string;
  inQty: number;
  inCost: number;
  unit: PurchaseUnit | null; // الوحدة لو كل الوارد بنفسها، وإلا null (مختلطة)
}

export interface InventorySoldRow {
  productId: string;
  name: string;
  outQty: number;
  revenue: number;
}

export interface InventorySummary {
  inQty: number;
  outQty: number;
  inCost: number;
  revenue: number;
  perItem: InventoryItemRow[];
  topSold: InventorySoldRow[];
}

/** مجموع تكلفة المشتريات (إجمالي الوارد) */
export function sumPurchaseCost(purchases: Purchase[]): number {
  return +purchases
    .reduce((sum, p) => sum + (p.totalCost ?? 0), 0)
    .toFixed(2);
}

function purchaseKey(p: Purchase): string {
  if (p.kind === "product") return `product:${p.productId ?? p.itemName}`;
  return `material:${p.materialId ?? p.itemName}`;
}

/** تجميع وارد المنتجات/المواد وصادر المبيعات — بدون ربط محاسبي */
export function computeInventoryStats(
  purchases: Purchase[],
  sales: Sale[],
  materials: Material[],
  products: Product[] = []
): InventorySummary {
  const materialMap = new Map(materials.map((m) => [m.id, m]));
  const productMap = new Map(products.map((p) => [p.id, p]));
  const itemRows = new Map<string, InventoryItemRow>();
  const soldRows = new Map<string, InventorySoldRow>();

  let inQty = 0;
  let outQty = 0;
  let inCost = 0;
  let revenue = 0;

  for (const p of purchases) {
    const key = purchaseKey(p);
    let row = itemRows.get(key);
    if (!row) {
      if (p.kind === "product") {
        const prod = p.productId ? productMap.get(p.productId) : undefined;
        row = {
          key,
          kind: "product",
          name: prod?.name ?? p.itemName,
          inQty: 0,
          inCost: 0,
          unit: p.unit,
        };
      } else {
        const mat = p.materialId ? materialMap.get(p.materialId) : undefined;
        row = {
          key,
          kind: "material",
          name: mat?.name ?? p.itemName,
          inQty: 0,
          inCost: 0,
          unit: p.unit,
        };
      }
      itemRows.set(key, row);
    }
    // لو تسجيلات الصنف بوحدات مختلفة → نعرض رقم مجرّد (unit = null)
    if (row.unit !== null && row.unit !== p.unit) row.unit = null;
    row.inQty += p.quantity;
    const cost = p.totalCost ?? 0;
    row.inCost = +(row.inCost + cost).toFixed(2);
    inQty += p.quantity;
    inCost += cost;
  }

  for (const sale of sales) {
    for (const item of sale.items) {
      let row = soldRows.get(item.productId);
      if (!row) {
        row = {
          productId: item.productId,
          name: item.name,
          outQty: 0,
          revenue: 0,
        };
        soldRows.set(item.productId, row);
      }
      row.outQty += item.quantity;
      row.revenue = +(row.revenue + item.subtotal).toFixed(2);
      outQty += item.quantity;
      revenue += item.subtotal;
    }
  }

  const perItem = [...itemRows.values()].sort((a, b) => {
    if (b.inCost !== a.inCost) return b.inCost - a.inCost;
    return b.inQty - a.inQty;
  });

  const topSold = [...soldRows.values()]
    .filter((r) => r.outQty > 0)
    .sort((a, b) => b.outQty - a.outQty)
    .slice(0, 8);

  return {
    inQty,
    outQty,
    inCost: +inCost.toFixed(2),
    revenue: +revenue.toFixed(2),
    perItem,
    topSold,
  };
}
