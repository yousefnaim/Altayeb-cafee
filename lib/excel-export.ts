import ExcelJS from "exceljs";
import { salePaymentMethodsLabel } from "./cash-payments";
import { CURRENCY } from "./config";
import { PAYMENT_METHODS, paymentMethodLabel } from "./payment-method";
import { purchaseUnitLabel } from "./purchase-unit";
import {
  computeStats,
  getCustomerSummaries,
  getDebtSummaries,
  getProductBuyers,
} from "./stats";
import type { Category, Product, Purchase, Sale } from "./types";

const CAFE_TZ = "Asia/Amman";
const MONEY_FMT = `#,##0.00 "${CURRENCY}"`;
const HEADER_FILL = "FF4F46E5"; // نيلي الثيم
const HEADER_FONT = "FFFFFFFF";

/* ============ أدوات مساعدة ============ */

function ammanDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: CAFE_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(iso));
}

function ammanTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: CAFE_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

function itemsText(sale: Sale): string {
  return sale.items.map((it) => `${it.name} ×${it.quantity}`).join("، ");
}

function newSheet(
  wb: ExcelJS.Workbook,
  name: string,
  columns: Partial<ExcelJS.Column>[]
): ExcelJS.Worksheet {
  const ws = wb.addWorksheet(name, {
    views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }],
  });
  ws.columns = columns;
  const header = ws.getRow(1);
  header.font = { bold: true, color: { argb: HEADER_FONT }, size: 12 };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: HEADER_FILL },
  };
  header.alignment = { vertical: "middle", horizontal: "center" };
  header.height = 22;
  return ws;
}

/** يلوّن صف الإجمالي بأسفل الورقة */
function totalRow(ws: ExcelJS.Worksheet, values: Record<string, unknown>) {
  const row = ws.addRow(values);
  row.font = { bold: true };
  row.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFEEF0FF" },
    };
  });
  return row;
}

function newWorkbook(): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = "الطيب كافيه";
  wb.created = new Date();
  return wb;
}

async function toBuffer(wb: ExcelJS.Workbook): Promise<Buffer> {
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

/* ============ المبيعات ============ */

export async function buildSalesWorkbook(sales: Sale[]): Promise<Buffer> {
  const wb = newWorkbook();
  const ws = newSheet(wb, "المبيعات", [
    { header: "#", key: "n", width: 6 },
    { header: "التاريخ", key: "date", width: 13 },
    { header: "الوقت", key: "time", width: 11 },
    { header: "الزبون", key: "customer", width: 20 },
    { header: "الحالة", key: "status", width: 10 },
    { header: "طريقة الدفع", key: "method", width: 12 },
    { header: "المنتجات", key: "items", width: 45 },
    { header: "عدد القطع", key: "qty", width: 11 },
    { header: "الإجمالي", key: "total", width: 14 },
    { header: "ملاحظة", key: "note", width: 24 },
  ]);

  for (let i = 0; i < sales.length; i++) {
    const s = sales[i];
    const qty = s.items.reduce((a, it) => a + it.quantity, 0);
    const row = ws.addRow({
      n: i + 1,
      date: ammanDate(s.createdAt),
      time: ammanTime(s.createdAt),
      customer: s.customerName || "زبون عابر",
      status: s.paymentStatus === "paid" ? "مدفوع" : "دين",
      method: salePaymentMethodsLabel(s),
      items: itemsText(s),
      qty,
      total: s.total,
      note: s.note || "",
    });
    row.getCell("total").numFmt = MONEY_FMT;
  }

  const grandTotal = +sales.reduce((a, s) => a + s.total, 0).toFixed(2);
  const grandQty = sales.reduce(
    (a, s) => a + s.items.reduce((b, i) => b + i.quantity, 0),
    0
  );
  const t = totalRow(ws, {
    customer: `الإجمالي (${sales.length} عملية)`,
    qty: grandQty,
    total: grandTotal,
  });
  t.getCell("total").numFmt = MONEY_FMT;

  return toBuffer(wb);
}

/* ============ الوارد (المشتريات) ============ */

export async function buildPurchasesWorkbook(
  purchases: Purchase[]
): Promise<Buffer> {
  const wb = newWorkbook();
  const ws = newSheet(wb, "الوارد", [
    { header: "#", key: "n", width: 6 },
    { header: "التاريخ", key: "date", width: 13 },
    { header: "الوقت", key: "time", width: 11 },
    { header: "الصنف", key: "item", width: 24 },
    { header: "النوع", key: "kind", width: 12 },
    { header: "الكمية", key: "qty", width: 10 },
    { header: "الوحدة", key: "unitName", width: 10 },
    { header: "تكلفة الوحدة", key: "unit", width: 14 },
    { header: "الإجمالي", key: "total", width: 14 },
    { header: "ملاحظة", key: "note", width: 24 },
  ]);

  for (let i = 0; i < purchases.length; i++) {
    const p = purchases[i];
    const row = ws.addRow({
      n: i + 1,
      date: ammanDate(p.createdAt),
      time: ammanTime(p.createdAt),
      item: p.itemName,
      kind: p.kind === "product" ? "منتج" : "مادة خام",
      qty: p.quantity,
      unitName: purchaseUnitLabel(p.unit),
      unit: p.unitCost ?? null,
      total: p.totalCost ?? null,
      note: p.note || "",
    });
    if (p.unitCost != null) row.getCell("unit").numFmt = MONEY_FMT;
    if (p.totalCost != null) row.getCell("total").numFmt = MONEY_FMT;
  }

  const grandQty = purchases.reduce((a, p) => a + p.quantity, 0);
  const grandCost = +purchases
    .reduce((a, p) => a + (p.totalCost ?? 0), 0)
    .toFixed(2);
  const t = totalRow(ws, {
    item: `الإجمالي (${purchases.length} تسجيل)`,
    qty: grandQty,
    total: grandCost,
  });
  t.getCell("total").numFmt = MONEY_FMT;

  return toBuffer(wb);
}

/* ============ الديون ============ */

export async function buildDebtsWorkbook(sales: Sale[]): Promise<Buffer> {
  const summaries = getDebtSummaries(sales);
  const wb = newWorkbook();
  const ws = newSheet(wb, "المدينون", [
    { header: "#", key: "n", width: 6 },
    { header: "الزبون", key: "customer", width: 22 },
    { header: "عدد الفواتير", key: "count", width: 13 },
    { header: "آخر دين", key: "last", width: 13 },
    { header: "المطلوب", key: "total", width: 14 },
    { header: "المنتجات", key: "items", width: 45 },
  ]);

  for (let i = 0; i < summaries.length; i++) {
    const d = summaries[i];
    const row = ws.addRow({
      n: i + 1,
      customer: d.customerName,
      count: d.salesCount,
      last: ammanDate(d.lastDate),
      total: d.total,
      items: d.products.map((p) => `${p.name} ×${p.quantity}`).join("، "),
    });
    row.getCell("total").numFmt = MONEY_FMT;
  }

  const grand = +summaries.reduce((a, d) => a + d.total, 0).toFixed(2);
  const t = totalRow(ws, {
    customer: `الإجمالي (${summaries.length} مدين)`,
    total: grand,
  });
  t.getCell("total").numFmt = MONEY_FMT;

  return toBuffer(wb);
}

/* ============ الزبائن ============ */

export async function buildCustomersWorkbook(sales: Sale[]): Promise<Buffer> {
  const summaries = getCustomerSummaries(sales);
  const wb = newWorkbook();
  const ws = newSheet(wb, "الزبائن", [
    { header: "#", key: "n", width: 6 },
    { header: "الاسم", key: "name", width: 22 },
    { header: "عدد الفواتير", key: "count", width: 13 },
    { header: "إجمالي المشتريات", key: "spent", width: 16 },
    { header: "المدفوع", key: "paid", width: 14 },
    { header: "الدين المتبقّي", key: "debt", width: 14 },
    { header: "آخر زيارة", key: "last", width: 13 },
    { header: "المنتجات", key: "items", width: 45 },
  ]);

  for (let i = 0; i < summaries.length; i++) {
    const c = summaries[i];
    const row = ws.addRow({
      n: i + 1,
      name: c.customerName,
      count: c.salesCount,
      spent: c.totalSpent,
      paid: c.totalPaid,
      debt: c.outstandingDebt,
      last: ammanDate(c.lastDate),
      items: c.products.map((p) => `${p.name} ×${p.quantity}`).join("، "),
    });
    row.getCell("spent").numFmt = MONEY_FMT;
    row.getCell("paid").numFmt = MONEY_FMT;
    row.getCell("debt").numFmt = MONEY_FMT;
  }

  return toBuffer(wb);
}

/* ============ المنتجات المبيوعة ============ */

export async function buildProductsSoldWorkbook(
  sales: Sale[]
): Promise<Buffer> {
  const products = getProductBuyers(sales);
  const wb = newWorkbook();
  const ws = newSheet(wb, "المنتجات المبيوعة", [
    { header: "#", key: "n", width: 6 },
    { header: "المنتج", key: "name", width: 24 },
    { header: "الكمية المباعة", key: "qty", width: 14 },
    { header: "الإيراد", key: "revenue", width: 14 },
    { header: "عدد المشترين", key: "buyers", width: 13 },
    { header: "المشترون", key: "list", width: 50 },
  ]);

  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    const row = ws.addRow({
      n: i + 1,
      name: p.name,
      qty: p.totalQty,
      revenue: p.revenue,
      buyers: p.buyers.length,
      list: p.buyers
        .map((b) => `${b.customerName} ×${b.quantity}`)
        .join("، "),
    });
    row.getCell("revenue").numFmt = MONEY_FMT;
  }

  return toBuffer(wb);
}

/* ============ الإحصائيات ============ */

export async function buildStatsWorkbook(
  sales: Sale[],
  products: Product[],
  categories: Category[]
): Promise<Buffer> {
  const stats = computeStats(sales, products, categories);
  const wb = newWorkbook();

  // ورقة الملخص
  const summary = newSheet(wb, "الملخص", [
    { header: "البند", key: "label", width: 24 },
    { header: "القيمة", key: "value", width: 18 },
  ]);
  const rows: { label: string; value: number; fmt: boolean }[] = [
    { label: "إجمالي المبيعات", value: stats.totalAll, fmt: true },
    { label: "المحصّل (مدفوع)", value: stats.totalPaid, fmt: true },
    { label: "مسحوب من الأرصدة", value: stats.fromWallet, fmt: true },
    { label: "ديون الفترة", value: stats.totalDebt, fmt: true },
    { label: "عدد العمليات", value: stats.salesCount, fmt: false },
    { label: "القطع المباعة", value: stats.itemsCount, fmt: false },
  ];
  for (const r of rows) {
    const row = summary.addRow({ label: r.label, value: r.value });
    if (r.fmt) row.getCell("value").numFmt = MONEY_FMT;
  }

  // تحصيل حسب طريقة الدفع (عدد العمليات + المبلغ)
  summary.addRow({});
  for (const m of PAYMENT_METHODS) {
    const s = stats.byMethod[m.value];
    summary.addRow({ label: `${m.label} — عدد`, value: s.count });
    const amt = summary.addRow({ label: `${m.label} — مبلغ`, value: s.total });
    amt.getCell("value").numFmt = MONEY_FMT;
  }

  // حسب المنتج
  const byProduct = newSheet(wb, "حسب المنتج", [
    { header: "#", key: "n", width: 6 },
    { header: "المنتج", key: "name", width: 24 },
    { header: "الكمية", key: "qty", width: 12 },
    { header: "الإيراد", key: "revenue", width: 14 },
  ]);
  for (let i = 0; i < stats.perProduct.length; i++) {
    const p = stats.perProduct[i];
    const row = byProduct.addRow({
      n: i + 1,
      name: p.name,
      qty: p.quantity,
      revenue: p.revenue,
    });
    row.getCell("revenue").numFmt = MONEY_FMT;
  }

  // حسب الفئة
  const byCat = newSheet(wb, "حسب الفئة", [
    { header: "#", key: "n", width: 6 },
    { header: "الفئة", key: "name", width: 24 },
    { header: "الكمية", key: "qty", width: 12 },
    { header: "الإيراد", key: "revenue", width: 14 },
  ]);
  for (let i = 0; i < stats.perCategory.length; i++) {
    const c = stats.perCategory[i];
    const row = byCat.addRow({
      n: i + 1,
      name: c.name,
      qty: c.quantity,
      revenue: c.revenue,
    });
    row.getCell("revenue").numFmt = MONEY_FMT;
  }

  // عبر الأيام
  const byDay = newSheet(wb, "عبر الأيام", [
    { header: "#", key: "n", width: 6 },
    { header: "التاريخ", key: "date", width: 14 },
    { header: "الإجمالي", key: "total", width: 14 },
  ]);
  for (let i = 0; i < stats.overTime.length; i++) {
    const d = stats.overTime[i];
    const row = byDay.addRow({ n: i + 1, date: d.date, total: d.total });
    row.getCell("total").numFmt = MONEY_FMT;
  }

  return toBuffer(wb);
}
