"use client";

import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { CURRENCY } from "@/lib/config";
import { formatMoney } from "@/lib/format";
import { listFailedSales, type PendingSale } from "@/lib/offline-db";
import { syncEngine } from "@/lib/sync-engine";
import { AlertTriangle, RotateCw, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";

interface Props {
  open: boolean;
  onClose: () => void;
}

/**
 * Modal لمراجعة الفواتير الفاشلة بعد ٥ محاولات — الرافع بيتخطاها،
 * فالكاشير لازم يقرر: يعيد المحاولة، أو يحذف الفاتورة نهائياً.
 */
export function FailedSalesModal({ open, onClose }: Props) {
  const [failed, setFailed] = useState<PendingSale[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    listFailedSales().then(setFailed);
  }, [open]);

  async function refresh() {
    const next = await listFailedSales();
    setFailed(next);
    if (next.length === 0) onClose();
  }

  async function retry(id: string) {
    setBusyId(id);
    try {
      await syncEngine.retrySale(id);
      toast("تمت إعادة المحاولة — بيتم الرفع الآن", "success");
      await refresh();
    } finally {
      setBusyId(null);
    }
  }

  async function discard(id: string) {
    if (!confirm("حذف الفاتورة نهائياً؟ لا يمكن التراجع.")) return;
    setBusyId(id);
    try {
      await syncEngine.discardSale(id);
      toast("تم الحذف", "success");
      await refresh();
    } finally {
      setBusyId(null);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-card rounded-[calc(var(--radius)+4px)] shadow-lg max-w-2xl w-full max-h-[85vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-2 font-bold text-foreground">
            <AlertTriangle size={20} className="text-danger" />
            فواتير فشل رفعها ({failed.length})
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground p-1"
            aria-label="إغلاق"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {failed.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              ما في فواتير فاشلة
            </div>
          ) : (
            failed.map((s) => {
              const total = s.payload.items.reduce(
                (sum, it) => sum + it.unitPrice * it.quantity,
                0
              );
              return (
                <div
                  key={s.id}
                  className="bg-muted/40 border border-border rounded-[var(--radius)] p-3"
                >
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <div className="font-bold text-foreground">
                        {formatMoney(total)}
                        <span className="text-muted-foreground text-xs font-normal mr-2">
                          {s.payload.items.length} صنف
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {new Date(s.createdAt).toLocaleString("ar", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </div>
                      {s.payload.customerName && (
                        <div className="text-sm text-foreground mt-1">
                          {s.payload.customerName}
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => retry(s.id)}
                        disabled={busyId === s.id}
                      >
                        <RotateCw size={14} />
                        إعادة
                      </Button>
                      <button
                        onClick={() => discard(s.id)}
                        disabled={busyId === s.id}
                        className="h-8 px-3 rounded-lg text-danger hover:bg-danger-bg text-sm font-semibold flex items-center gap-1 disabled:opacity-50"
                      >
                        <Trash2 size={14} />
                        احذف
                      </button>
                    </div>
                  </div>
                  <div className="text-xs bg-danger-bg text-danger rounded px-2 py-1 font-mono">
                    {s.lastError ?? "خطأ غير معروف"} · {s.attempts} محاولات
                  </div>
                  <details className="mt-2 text-xs">
                    <summary className="cursor-pointer text-muted-foreground">
                      تفاصيل الأصناف
                    </summary>
                    <ul className="mt-1 space-y-0.5 text-foreground">
                      {s.payload.items.map((it, i) => (
                        <li key={i} className="flex justify-between">
                          <span>
                            منتج {it.productId.slice(0, 8)} × {it.quantity}
                          </span>
                          <span className="tabular-nums">
                            {it.unitPrice.toFixed(2)} {CURRENCY}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
