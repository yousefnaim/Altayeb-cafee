import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatCardSkeleton } from "./shared";

/**
 * سكيلتون دقيق لصفحات التحليل ذات القائمة (الزبائن / المنتجات المبيوعة):
 * زر تصدير + بطاقتَي ملخص + شريط فلتر وبحث + قائمة بطاقات قابلة للتوسيع.
 */
export function AnalyticsListSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="جارٍ التحميل">
      {/* ملخص */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCardSkeleton style={{ animationDelay: "0ms" }} />
        <StatCardSkeleton style={{ animationDelay: "60ms" }} />
      </div>

      {/* شريط الفلتر + البحث + التصدير */}
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <Skeleton className="h-11 w-64 rounded-[var(--radius)]" />
        <div className="flex items-center gap-3">
          <Skeleton className="h-11 w-44 rounded-[var(--radius)]" />
          <Skeleton className="h-11 w-32 rounded-[var(--radius)]" />
        </div>
      </div>

      {/* قائمة البطاقات */}
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card
            key={i}
            className="overflow-hidden"
            style={{ animationDelay: `${120 + i * 60}ms` }}
          >
            <div className="p-4 flex items-center gap-4 flex-wrap">
              <Skeleton className="w-12 h-12 rounded-full shrink-0" />
              <div className="flex-1 min-w-[140px] space-y-2">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-3 w-44" />
              </div>
              <div className="space-y-1.5 flex flex-col items-end">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-6 w-20" />
              </div>
            </div>
            <div className="border-t border-border py-2.5 flex justify-center">
              <Skeleton className="h-4 w-24" />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
