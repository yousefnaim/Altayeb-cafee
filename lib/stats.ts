import { ammanDayBounds } from "./sales-filters";
import type { Category, PaymentMethod, Product, Sale } from "./types";
import { owedRemainder, saleCollected, walletPaidOf } from "./wallet";

/* ============ الديون ============ */

export interface DebtProductLine {
  name: string;
  quantity: number;
}

export interface DebtSummary {
  customerId: string;
  customerName: string;
  total: number;
  salesCount: number;
  products: DebtProductLine[];
  sales: Sale[];
  lastDate: string;
}

/** تجميع فواتير الدين غير المسددة حسب الزبون */
export function getDebtSummaries(sales: Sale[]): DebtSummary[] {
  const debts = sales.filter((s) => s.paymentStatus === "debt");
  const map = new Map<string, DebtSummary>();

  for (const sale of debts) {
    const key = sale.customerId ?? sale.customerName ?? "غير معروف";
    let entry = map.get(key);
    if (!entry) {
      entry = {
        customerId: sale.customerId ?? key,
        customerName: sale.customerName ?? "غير معروف",
        total: 0,
        salesCount: 0,
        products: [],
        sales: [],
        lastDate: sale.createdAt,
      };
      map.set(key, entry);
    }
    entry.total = +(entry.total + owedRemainder(sale)).toFixed(2);
    entry.salesCount += 1;
    entry.sales.push(sale);
    if (new Date(sale.createdAt) > new Date(entry.lastDate)) {
      entry.lastDate = sale.createdAt;
    }
    for (const item of sale.items) {
      const existing = entry.products.find((p) => p.name === item.name);
      if (existing) existing.quantity += item.quantity;
      else entry.products.push({ name: item.name, quantity: item.quantity });
    }
  }

  return [...map.values()].sort((a, b) => b.total - a.total);
}

/** إجمالي الديون غير المسددة (كل الوقت) — الباقي بعد السحب من الرصيد */
export function outstandingDebtTotal(sales: Sale[]): number {
  return +sales
    .reduce((sum, s) => sum + owedRemainder(s), 0)
    .toFixed(2);
}

/* ============ الزبائن (كل المبيعات) ============ */

export interface CustomerProductLine {
  name: string;
  quantity: number;
}

export interface CustomerSummary {
  customerId: string;
  customerName: string;
  totalSpent: number; // قيمة كل فواتيره (مدفوع + دين)
  totalPaid: number; // المحصّل فعلياً
  outstandingDebt: number; // الدين غير المسدّد
  salesCount: number;
  products: CustomerProductLine[];
  sales: Sale[]; // مرتّبة بالأحدث
  lastDate: string;
}

/**
 * تجميع كل المبيعات حسب الزبون — للبيوع اللي عليها اسم زبون فقط
 * (البيوع بدون اسم = «زبون عابر» تُستثنى من قائمة الزبائن).
 */
export function getCustomerSummaries(sales: Sale[]): CustomerSummary[] {
  const map = new Map<string, CustomerSummary>();

  for (const sale of sales) {
    const name = sale.customerName?.trim();
    if (!name) continue; // زبون عابر — مالوش ملف
    const key = sale.customerId ?? name;

    let entry = map.get(key);
    if (!entry) {
      entry = {
        customerId: sale.customerId ?? key,
        customerName: name,
        totalSpent: 0,
        totalPaid: 0,
        outstandingDebt: 0,
        salesCount: 0,
        products: [],
        sales: [],
        lastDate: sale.createdAt,
      };
      map.set(key, entry);
    }

    entry.totalSpent = +(entry.totalSpent + sale.total).toFixed(2);
    entry.totalPaid = +(entry.totalPaid + saleCollected(sale)).toFixed(2);
    entry.outstandingDebt = +(
      entry.outstandingDebt + owedRemainder(sale)
    ).toFixed(2);
    entry.salesCount += 1;
    entry.sales.push(sale);
    if (new Date(sale.createdAt) > new Date(entry.lastDate)) {
      entry.lastDate = sale.createdAt;
    }
    for (const item of sale.items) {
      const existing = entry.products.find((p) => p.name === item.name);
      if (existing) existing.quantity += item.quantity;
      else entry.products.push({ name: item.name, quantity: item.quantity });
    }
  }

  for (const entry of map.values()) {
    entry.sales.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    entry.products.sort((a, b) => b.quantity - a.quantity);
  }

  return [...map.values()].sort((a, b) => b.totalSpent - a.totalSpent);
}

/* ============ المنتجات المبيوعة (مين اشترى) ============ */

export interface ProductBuyer {
  customerName: string; // «زبون عابر» للبيوع بدون اسم
  quantity: number;
  revenue: number;
  lastDate: string;
}

export interface ProductBuyers {
  productId: string;
  name: string;
  totalQty: number;
  revenue: number;
  buyers: ProductBuyer[];
}

const WALK_IN_LABEL = "زبون عابر";

/**
 * لكل منتج: الكمية الكليّة المباعة والإيراد وقائمة المشترين مع كمية كل واحد.
 * البيوع بدون اسم زبون تتجمّع تحت «زبون عابر».
 */
export function getProductBuyers(sales: Sale[]): ProductBuyers[] {
  const map = new Map<string, ProductBuyers>();

  for (const sale of sales) {
    const buyerName = sale.customerName?.trim() || WALK_IN_LABEL;
    for (const item of sale.items) {
      let entry = map.get(item.productId);
      if (!entry) {
        entry = {
          productId: item.productId,
          name: item.name,
          totalQty: 0,
          revenue: 0,
          buyers: [],
        };
        map.set(item.productId, entry);
      }
      entry.totalQty += item.quantity;
      entry.revenue = +(entry.revenue + item.subtotal).toFixed(2);

      const buyer = entry.buyers.find((b) => b.customerName === buyerName);
      if (buyer) {
        buyer.quantity += item.quantity;
        buyer.revenue = +(buyer.revenue + item.subtotal).toFixed(2);
        if (new Date(sale.createdAt) > new Date(buyer.lastDate)) {
          buyer.lastDate = sale.createdAt;
        }
      } else {
        entry.buyers.push({
          customerName: buyerName,
          quantity: item.quantity,
          revenue: +item.subtotal.toFixed(2),
          lastDate: sale.createdAt,
        });
      }
    }
  }

  for (const entry of map.values()) {
    entry.buyers.sort((a, b) => b.quantity - a.quantity);
  }

  return [...map.values()].sort((a, b) => b.totalQty - a.totalQty);
}

/* ============ الإحصائيات ============ */

export interface ProductStat {
  productId: string;
  name: string;
  quantity: number;
  revenue: number;
}

export interface CategoryStat {
  categoryId: string;
  name: string;
  color: string;
  quantity: number;
  revenue: number;
}

export interface DayStat {
  date: string; // yyyy-mm-dd
  label: string; // dd/mm
  total: number;
}

/** تحصيل طريقة دفع: عدد العمليات والمبلغ النقدي المحصّل بها */
export interface MethodStat {
  count: number;
  total: number;
}

export type MethodStats = Record<PaymentMethod, MethodStat>;

export interface Stats {
  salesCount: number;
  itemsCount: number;
  totalAll: number; // قيمة كل المبيعات (مدفوع + دين)
  totalPaid: number; // المحصّل فعلياً (كاش + مسحوب من الرصيد)
  totalDebt: number; // ديون غير مسددة ضمن الفترة (الباقي بعد الرصيد)
  fromWallet: number; // المسحوب من أرصدة الزبائن ضمن الفترة
  byMethod: MethodStats; // تحصيل نقدي حسب وسيلة الدفع (كاش/بال باي/جوال باي/بنك فلسطين)
  perProduct: ProductStat[];
  perCategory: CategoryStat[];
  overTime: DayStat[];
  topProduct: ProductStat | null;
}

function emptyMethodStats(): MethodStats {
  return {
    cash: { count: 0, total: 0 },
    palpay: { count: 0, total: 0 },
    jawwal: { count: 0, total: 0 },
    bop: { count: 0, total: 0 },
  };
}

function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

/**
 * حساب الإحصائيات من قائمة مبيعات (مفلترة مسبقاً بالتاريخ لو لزم).
 * الكميّات تُحسب لكل المبيعات (اللي طلعت من الرف) — مدفوع + دين.
 */
export function computeStats(
  sales: Sale[],
  products: Product[],
  categories: Category[]
): Stats {
  const productMap = new Map(products.map((p) => [p.id, p]));
  const perProductMap = new Map<string, ProductStat>();
  const perCategoryMap = new Map<string, CategoryStat>();
  const perDayMap = new Map<string, number>();

  let itemsCount = 0;
  let totalAll = 0;
  let totalPaid = 0;
  let totalDebt = 0;
  let fromWallet = 0;
  const byMethod = emptyMethodStats();

  for (const sale of sales) {
    totalAll += sale.total;
    totalPaid += saleCollected(sale);
    totalDebt += owedRemainder(sale);
    fromWallet += walletPaidOf(sale);

    // المبلغ المحصّل نقداً الآن (الكل ناقص الدين والمسحوب من الرصيد)
    const cashPaid = +(saleCollected(sale) - walletPaidOf(sale)).toFixed(2);
    if (sale.paymentMethod && cashPaid > 0) {
      const m = byMethod[sale.paymentMethod];
      m.count += 1;
      m.total = +(m.total + cashPaid).toFixed(2);
    }

    perDayMap.set(
      dayKey(sale.createdAt),
      +( (perDayMap.get(dayKey(sale.createdAt)) ?? 0) + sale.total ).toFixed(2)
    );

    for (const item of sale.items) {
      itemsCount += item.quantity;
      const prod = productMap.get(item.productId);

      const ps = perProductMap.get(item.productId) ?? {
        productId: item.productId,
        name: item.name,
        quantity: 0,
        revenue: 0,
      };
      ps.quantity += item.quantity;
      ps.revenue = +(ps.revenue + item.subtotal).toFixed(2);
      perProductMap.set(item.productId, ps);

      const catId = prod?.categoryId ?? "غير مصنّف";
      const cat = categories.find((c) => c.id === catId);
      const cs = perCategoryMap.get(catId) ?? {
        categoryId: catId,
        name: cat?.name ?? "غير مصنّف",
        color: cat?.color ?? "#eee",
        quantity: 0,
        revenue: 0,
      };
      cs.quantity += item.quantity;
      cs.revenue = +(cs.revenue + item.subtotal).toFixed(2);
      perCategoryMap.set(catId, cs);
    }
  }

  const perProduct = [...perProductMap.values()].sort(
    (a, b) => b.quantity - a.quantity
  );
  const perCategory = [...perCategoryMap.values()].sort(
    (a, b) => b.revenue - a.revenue
  );
  const overTime: DayStat[] = [...perDayMap.entries()]
    .map(([date, total]) => {
      const [, m, d] = date.split("-");
      return { date, label: `${d}/${m}`, total: +total.toFixed(2) };
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    salesCount: sales.length,
    itemsCount,
    totalAll: +totalAll.toFixed(2),
    totalPaid: +totalPaid.toFixed(2),
    totalDebt: +totalDebt.toFixed(2),
    fromWallet: +fromWallet.toFixed(2),
    byMethod,
    perProduct,
    perCategory,
    overTime,
    topProduct: perProduct[0] ?? null,
  };
}

/** فلترة المبيعات بمدى تاريخي (بالأيام من الآن) */
export function filterSalesByDays(sales: Sale[], days: number | null): Sale[] {
  if (!days) return sales;
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return sales.filter((s) => new Date(s.createdAt).getTime() >= cutoff);
}

export type StatsRange = "today" | "7" | "30" | "all";

/** فلترة المبيعات حسب فترة — «اليوم» = يوم تقويمي بتوقيت عمّان */
export function filterSalesByRange(sales: Sale[], range: StatsRange): Sale[] {
  if (range === "all") return sales;
  if (range === "today") {
    const { start, end } = ammanDayBounds();
    const s = start.getTime();
    const e = end.getTime();
    return sales.filter((sale) => {
      const t = new Date(sale.createdAt).getTime();
      return t >= s && t <= e;
    });
  }
  return filterSalesByDays(sales, range === "7" ? 7 : 30);
}

/**
 * دمج كل المنتجات النشطة مع إحصائيات المبيعات —
 * المنتجات اللي ما انباعت تظهر بكمية ٠ في الآخر.
 */
export function mergeProductStats(
  products: Product[],
  perProduct: ProductStat[]
): ProductStat[] {
  const soldMap = new Map(perProduct.map((p) => [p.productId, p]));
  const merged: ProductStat[] = products
    .filter((p) => p.isActive)
    .map((p) => {
      const sold = soldMap.get(p.id);
      return {
        productId: p.id,
        name: p.name,
        quantity: sold?.quantity ?? 0,
        revenue: sold?.revenue ?? 0,
      };
    });

  // منتجات انباعت ثم حُذفت أو أُوقفت — نبقيها في القائمة
  for (const sold of perProduct) {
    if (!merged.some((m) => m.productId === sold.productId)) {
      merged.push(sold);
    }
  }

  return merged.sort((a, b) => {
    if (b.quantity !== a.quantity) return b.quantity - a.quantity;
    return a.name.localeCompare(b.name, "ar");
  });
}
