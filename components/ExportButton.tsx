"use client";

import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { Download } from "lucide-react";
import { useState } from "react";

type ExportType =
  | "sales"
  | "debts"
  | "customers"
  | "products"
  | "stats"
  | "purchases";

interface Props {
  type: ExportType;
  params?: Record<string, string>;
  label?: string;
}

/** استخراج اسم الملف من ترويسة Content-Disposition (يدعم UTF-8) */
function filenameFromHeader(header: string | null): string | null {
  if (!header) return null;
  const star = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (star?.[1]) return decodeURIComponent(star[1]);
  const plain = header.match(/filename="?([^";]+)"?/i);
  return plain?.[1] ?? null;
}

export function ExportButton({ type, params, label = "تصدير Excel" }: Props) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);

  async function onExport() {
    setLoading(true);
    try {
      const qs = new URLSearchParams(params).toString();
      const res = await fetch(`/api/export/${type}${qs ? `?${qs}` : ""}`);
      if (!res.ok) throw new Error("فشل التصدير");
      const blob = await res.blob();
      const filename =
        filenameFromHeader(res.headers.get("Content-Disposition")) ??
        `${type}.xlsx`;

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast("تم تصدير الملف بنجاح", "success");
    } catch (e) {
      toast(e instanceof Error ? e.message : "تعذّر التصدير", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      variant="secondary"
      onClick={onExport}
      disabled={loading}
      className="shrink-0"
    >
      <Download size={18} />
      {loading ? "جارٍ التصدير…" : label}
    </Button>
  );
}
