import { CURRENCY } from "./config";

/** تنسيق المبلغ مع رمز العملة — أرقام لاتينية للوضوح */
export function formatMoney(amount: number): string {
  const n = Number.isFinite(amount) ? amount : 0;
  return `${n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${CURRENCY}`;
}

/** رقم بدون كسور لو صحيح */
export function formatNumber(n: number): string {
  return n.toLocaleString("en-US");
}

/** التاريخ بصيغة يوم/شهر/سنة */
export function formatDate(date: string | Date | null | undefined): string {
  const d = date == null || typeof date === "string" ? new Date(date ?? NaN) : date;
  if (Number.isNaN(d.getTime())) return "—";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

/** التاريخ + الوقت */
export function formatDateTime(date: string | Date | null | undefined): string {
  const d = date == null || typeof date === "string" ? new Date(date ?? NaN) : date;
  if (Number.isNaN(d.getTime())) return "—";
  const time = d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
  return `${formatDate(d)} — ${time}`;
}

/** اسم الشهر بالعربي */
const AR_MONTHS = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];
export function arabicMonth(monthIndex: number): string {
  return AR_MONTHS[monthIndex] ?? "";
}
