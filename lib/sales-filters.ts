import type { PaymentMethod, PaymentStatus } from "./types";

/** توقيت الكافيه — الأردن ثابت على UTC+3 */
const CAFE_TZ = "Asia/Amman";
const CAFE_OFFSET = "+03:00";

export type SalesRange = "all" | "today" | "7" | "30";

/** تاريخ اليوم بتوقيت عمّان بصيغة YYYY-MM-DD */
function ammanDateString(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: CAFE_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** بداية ونهاية اليوم الحالي بتوقيت عمّان */
export function ammanDayBounds(now = new Date()): { start: Date; end: Date } {
  const dateStr = ammanDateString(now);
  return {
    start: new Date(`${dateStr}T00:00:00.000${CAFE_OFFSET}`),
    end: new Date(`${dateStr}T23:59:59.999${CAFE_OFFSET}`),
  };
}

/** حدود الفترة كـ ISO strings — للاستخدام مع Supabase (gte/lte) أو تمريرها للدوال */
export function dateRangeBounds(
  range: SalesRange | string | null
): { start?: string; end?: string } {
  if (range === "today") {
    const { start, end } = ammanDayBounds();
    return { start: start.toISOString(), end: end.toISOString() };
  }
  if (range === "7" || range === "30") {
    const days = range === "7" ? 7 : 30;
    return {
      start: new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString(),
    };
  }
  return {};
}

export interface SalesFilterValues {
  status?: PaymentStatus;
  method?: PaymentMethod;
  q?: string;
  customerId?: string;
  start?: string;
  end?: string;
}

const METHODS: readonly PaymentMethod[] = ["cash", "palpay", "jawwal", "bop"];

/** وسيلة الدفع من الـ query أو undefined لو غير معروفة */
export function parsePaymentMethod(
  raw: string | null
): PaymentMethod | undefined {
  return METHODS.includes(raw as PaymentMethod)
    ? (raw as PaymentMethod)
    : undefined;
}

export function parseSalesFilters(
  searchParams: URLSearchParams
): SalesFilterValues {
  const f: SalesFilterValues = {};

  const status = searchParams.get("status");
  if (status === "paid" || status === "debt") f.status = status;

  const method = parsePaymentMethod(searchParams.get("method"));
  if (method) f.method = method;

  const q = searchParams.get("q")?.trim();
  if (q) f.q = q;

  const customerId = searchParams.get("customerId")?.trim();
  if (customerId) f.customerId = customerId;

  const { start, end } = dateRangeBounds(searchParams.get("range") ?? "all");
  if (start) f.start = start;
  if (end) f.end = end;

  return f;
}

export interface PurchasesFilterValues {
  start?: string;
  end?: string;
}

export function parsePurchasesFilters(
  searchParams: URLSearchParams
): PurchasesFilterValues {
  const { start, end } = dateRangeBounds(searchParams.get("range") ?? "all");
  const f: PurchasesFilterValues = {};
  if (start) f.start = start;
  if (end) f.end = end;
  return f;
}
