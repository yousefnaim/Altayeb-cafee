"use client";

import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { RESET_CONFIRM_PHRASE } from "@/lib/config";
import { clearLocalData } from "@/lib/offline-db";
import { useSyncCounts } from "@/lib/sync-engine";
import { AlertTriangle, CloudOff, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

interface Props {
  open: boolean;
  onClose: () => void;
}

/** الجداول اللي بتنمسح، بترتيب العرض */
const WIPED: { key: string; label: string }[] = [
  { key: "sales", label: "الفواتير والديون" },
  { key: "customers", label: "الزبائن" },
  { key: "deposits", label: "شحنات الرصيد" },
  { key: "purchases", label: "سجل الوارد" },
  { key: "materials", label: "المواد الخام" },
];

const KEPT: { key: string; label: string }[] = [
  { key: "products", label: "المنتجات" },
  { key: "categories", label: "الفئات" },
];

/**
 * تصفير بيانات التشغيل — بيمسح المبيعات والزبائن والديون والوارد والمواد،
 * وبيبقّي المنتجات والفئات. الحذف نهائي وما إله رجعة.
 */
export function ResetDataModal({ open, onClose }: Props) {
  const toast = useToast();
  const { pending, failed } = useSyncCounts();
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  // فواتير محلية لسّه ما انرفعت — الحذف قبل رفعها بيضيّعها
  const unsynced = pending + failed;

  useEffect(() => {
    if (!open) return;
    setConfirm("");
    setCounts(null);
    let alive = true;
    fetch("/api/admin/reset")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (alive && data) setCounts(data as Record<string, number>);
      })
      .catch(() => {
        /* العدّ زينة — الحذف بيشتغل بدونه */
      });
    return () => {
      alive = false;
    };
  }, [open]);

  const phraseOk = confirm.trim() === RESET_CONFIRM_PHRASE;
  const blocked = unsynced > 0;

  async function submit() {
    if (!phraseOk || blocked) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: confirm.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message ?? "تعذّر حذف البيانات");

      // امسح النسخة المحلية كمان عشان ما ترجع بيانات قديمة بعد التحديث
      await clearLocalData();
      toast("تم حذف البيانات — المنتجات والفئات محفوظة", "success");
      // تحديث كامل: يعيد بناء الحالة والـ snapshot من السيرفر النظيف
      setTimeout(() => window.location.reload(), 600);
    } catch (e) {
      toast(e instanceof Error ? e.message : "تعذّر حذف البيانات", "error");
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={busy ? () => {} : onClose} title="حذف البيانات">
      <div className="space-y-4">
        <div className="flex gap-3 rounded-[var(--radius)] bg-danger-bg p-3.5">
          <AlertTriangle className="text-danger shrink-0 mt-0.5" size={20} />
          <p className="text-sm font-semibold text-danger leading-relaxed">
            الحذف نهائي وما إله رجعة. تأكد إنك صدّرت أي تقرير بتحتاجه قبل ما
            تكمل.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-[var(--radius)] border border-danger/30 p-3">
            <div className="text-xs font-bold text-danger mb-2">
              بينمسح نهائياً
            </div>
            <ul className="space-y-1.5">
              {WIPED.map((t) => (
                <li
                  key={t.key}
                  className="flex items-center justify-between text-sm text-foreground"
                >
                  <span>{t.label}</span>
                  <span className="font-bold tabular-nums text-muted-foreground">
                    {counts ? counts[t.key] ?? 0 : "…"}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[var(--radius)] border border-success/30 p-3">
            <div className="text-xs font-bold text-success mb-2">بيضل زي ما هو</div>
            <ul className="space-y-1.5">
              {KEPT.map((t) => (
                <li
                  key={t.key}
                  className="flex items-center justify-between text-sm text-foreground"
                >
                  <span>{t.label}</span>
                  <span className="font-bold tabular-nums text-muted-foreground">
                    {counts ? counts[t.key] ?? 0 : "…"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {blocked ? (
          <div className="flex gap-3 rounded-[var(--radius)] bg-muted p-3.5">
            <CloudOff className="text-muted-foreground shrink-0 mt-0.5" size={20} />
            <p className="text-sm font-semibold text-foreground leading-relaxed">
              في {unsynced} فاتورة محفوظة على الجهاز وما انرفعت للسيرفر بعد.
              استنى المزامنة تخلص قبل الحذف، وإلا رح تضيع.
            </p>
          </div>
        ) : (
          <div>
            <Label htmlFor="reset-confirm">
              اكتب{" "}
              <span className="font-extrabold text-danger">
                {RESET_CONFIRM_PHRASE}
              </span>{" "}
              للتأكيد
            </Label>
            <Input
              id="reset-confirm"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
              placeholder={RESET_CONFIRM_PHRASE}
              autoComplete="off"
              autoFocus
            />
          </div>
        )}

        <div className="flex gap-2 pt-1">
          <Button
            variant="secondary"
            className="flex-1"
            onClick={onClose}
            disabled={busy}
          >
            إلغاء
          </Button>
          <Button
            variant="danger"
            className="flex-1"
            onClick={submit}
            disabled={busy || blocked || !phraseOk}
          >
            <Trash2 size={16} />
            {busy ? "جارٍ الحذف…" : "احذف البيانات"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
