import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatCardSkeleton } from "./shared";

export function DebtsSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="جارٍ التحميل"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCardSkeleton style={{ animationDelay: "0ms" }} />
        <StatCardSkeleton style={{ animationDelay: "60ms" }} />
      </div>

      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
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
                <Skeleton className="h-3 w-12" />
                <Skeleton className="h-6 w-20" />
              </div>
              <Skeleton className="h-10 w-28 rounded-[var(--radius)] shrink-0" />
            </div>
            <div className="px-4 pb-3 flex flex-wrap gap-1.5">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
            <div className="border-t border-border py-2.5 flex justify-center">
              <Skeleton className="h-4 w-28" />
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
