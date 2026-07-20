import type { SaleItem } from "@/lib/types";
import type { SupabaseClient } from "@supabase/supabase-js";

/** بند وارد من العميل — السعر يُقبل فقط للمنتجات مفتوحة السعر */
export interface SaleItemInput {
  productId: string;
  quantity: number;
  price?: number;
}

export type BuildSaleItemsResult =
  | { ok: true; items: SaleItem[]; total: number }
  | { ok: false; message: string };

/**
 * يبني بنود الفاتورة بأسعار من الداتا بيز — ما نثق بأسعار العميل.
 * الاستثناء الوحيد: المنتج المعلّم isOpenPrice (بهارات/مكسرات) بياخد السعر
 * المُرسل، لأن البائع بيحدده وقت البيع. المنتج العادي بيتجاهل item.price تماماً.
 */
export async function buildSaleItems(
  supabase: SupabaseClient,
  items: SaleItemInput[]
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

    let unitPrice = product.price as number;
    if (product.isOpenPrice) {
      if (item.price == null || item.price <= 0) {
        return { ok: false, message: `لازم تحدد سعر لـ ${product.name}` };
      }
      unitPrice = +item.price.toFixed(2);
    }

    saleItems.push({
      productId: product.id as string,
      name: product.name as string,
      price: unitPrice,
      quantity: item.quantity,
      subtotal: +(unitPrice * item.quantity).toFixed(2),
    });
  }

  const total = +saleItems.reduce((s, i) => s + i.subtotal, 0).toFixed(2);
  return { ok: true, items: saleItems, total };
}
