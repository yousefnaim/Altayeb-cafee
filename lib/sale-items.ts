import type { SaleItem } from "@/lib/types";
import type { SupabaseClient } from "@supabase/supabase-js";

/** بند وارد من العميل — price للمنتجات مفتوحة السعر، unitPrice للأوفلاين */
export interface SaleItemInput {
  productId: string;
  quantity: number;
  price?: number;
  unitPrice?: number;
}

export type BuildSaleItemsResult =
  | { ok: true; items: SaleItem[]; total: number }
  | { ok: false; message: string };

export interface BuildSaleItemsOptions {
  /** لو true: نستخدم item.unitPrice لأي منتج، وخزّن سعر الكتالوج للمراجعة */
  offline?: boolean;
}

/**
 * يبني بنود الفاتورة بأسعار موثوقة.
 *  • أونلاين: السعر من الداتا بيز (إلا مفتوح السعر → item.price)
 *  • أوفلاين: item.unitPrice لأي منتج، لأن الزبون فعلاً دفع السعر اللي شافه
 *    وقت البيع، حتى لو سعر الكتالوج انتغيّر قبل ما ترفع الفاتورة.
 *    ونخزن سعر الكتالوج الحالي في catalogPriceAtSync لو خالف — للمراجعة.
 */
export async function buildSaleItems(
  supabase: SupabaseClient,
  items: SaleItemInput[],
  opts: BuildSaleItemsOptions = {}
): Promise<BuildSaleItemsResult> {
  const ids = items.map((i) => i.productId);
  const { data: products, error } = await supabase
    .from("products")
    .select("id, name, price, isOpenPrice")
    .in("id", ids);
  if (error) return { ok: false, message: error.message };

  const productMap = new Map((products ?? []).map((p) => [p.id as string, p]));

  const saleItems: SaleItem[] = [];
  for (const item of items) {
    const product = productMap.get(item.productId);
    if (!product) {
      return { ok: false, message: "منتج غير موجود في الطلب" };
    }

    const catalogPrice = product.price as number;
    let unitPrice: number;
    let catalogPriceAtSync: number | undefined;

    if (opts.offline) {
      // الأوفلاين: نثق بسعر البيع (unitPrice أولاً، price fallback للتوافق)
      const offlinePrice = item.unitPrice ?? item.price;
      if (offlinePrice == null || offlinePrice <= 0) {
        return { ok: false, message: `سعر مفقود لـ ${product.name}` };
      }
      unitPrice = +offlinePrice.toFixed(2);
      // خزّن سعر الكتالوج فقط إذا اختلف — للمراجعة اللاحقة
      if (Math.abs(unitPrice - catalogPrice) > 0.001) {
        catalogPriceAtSync = catalogPrice;
      }
    } else if (product.isOpenPrice) {
      if (item.price == null || item.price <= 0) {
        return { ok: false, message: `لازم تحدد سعر لـ ${product.name}` };
      }
      unitPrice = +item.price.toFixed(2);
    } else {
      unitPrice = catalogPrice;
    }

    const saleItem: SaleItem = {
      productId: product.id as string,
      name: product.name as string,
      price: unitPrice,
      quantity: item.quantity,
      subtotal: +(unitPrice * item.quantity).toFixed(2),
    };
    if (catalogPriceAtSync !== undefined) {
      saleItem.catalogPriceAtSync = catalogPriceAtSync;
    }
    saleItems.push(saleItem);
  }

  const total = +saleItems.reduce((s, i) => s + i.subtotal, 0).toFixed(2);
  return { ok: true, items: saleItems, total };
}
