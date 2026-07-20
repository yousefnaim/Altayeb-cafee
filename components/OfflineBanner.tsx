"use client";

import { FailedSalesModal } from "@/components/FailedSalesModal";
import { useToast } from "@/components/ui/Toast";
import { useOnline } from "@/lib/connectivity";
import { syncEngine, useSyncCounts } from "@/lib/sync-engine";
import { AlertTriangle, CloudOff, CloudUpload } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * شريط علوي دائم للفواتير الأوفلاين:
 *  • أوفلاين → أحمر خفيف مع عدّ pending
 *  • أونلاين مع pending → أزرق (رفع جاري)
 *  • أونلاين مع failed → تحذير أصفر مع رابط للـ modal
 *  • أونلاين مع كليهما = 0 → مخفي
 * البند failed يظهر دائماً كبادج قابل للضغط بجانب الحالة.
 */
export function OfflineBanner() {
  const isOnline = useOnline();
  const { pending, failed } = useSyncCounts();
  const toast = useToast();
  const [reviewOpen, setReviewOpen] = useState(false);
  // نتفادى hydration mismatch — الحالة قائمة على APIs العميل فقط
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const unsub = syncEngine.onEvent((evt) => {
      if (evt.type === "drained") {
        toast(`✓ تم رفع ${evt.count} فاتورة`, "success");
      } else if (evt.type === "session-expired") {
        toast("انتهت الجلسة — سجّل دخول لرفع الفواتير المعلّقة", "error");
      } else if (evt.type === "failed") {
        toast(`فشل رفع فاتورة — راجع من البانر`, "error");
      }
    });
    return unsub;
  }, [toast]);

  if (!mounted) return null;
  const hasWork = !isOnline || pending > 0 || failed > 0;
  if (!hasWork) return null;

  const bg = !isOnline
    ? "bg-danger-bg text-danger border-b border-danger/20"
    : pending > 0
      ? "bg-primary/10 text-primary border-b border-primary/20"
      : "bg-warning-bg text-warning border-b border-warning/20";
  const Icon = !isOnline ? CloudOff : pending > 0 ? CloudUpload : AlertTriangle;

  const label = !isOnline
    ? pending > 0
      ? `غير متصل — البيع مفعّل، فواتير بانتظار الرفع: ${pending}`
      : `غير متصل — البيع الجديد مفعّل، الرفع سيتم تلقائياً`
    : pending > 0
      ? `يتم رفع ${pending} فاتورة معلّقة…`
      : `في ${failed} فاتورة فشل رفعها`;

  return (
    <>
      <div
        className={`${bg} px-4 py-2 text-sm font-semibold flex items-center justify-center gap-3 sticky top-0 z-40`}
      >
        <span className="flex items-center gap-2">
          <Icon size={16} />
          {label}
        </span>
        {failed > 0 && (
          <button
            onClick={() => setReviewOpen(true)}
            className="inline-flex items-center gap-1 h-7 px-3 rounded-full bg-danger text-white text-xs font-bold hover:brightness-110"
          >
            <AlertTriangle size={12} />
            {failed} فاشلة — راجعها
          </button>
        )}
      </div>
      <FailedSalesModal open={reviewOpen} onClose={() => setReviewOpen(false)} />
    </>
  );
}
