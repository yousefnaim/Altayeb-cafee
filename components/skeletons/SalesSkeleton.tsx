import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { SaleRowSkeleton } from "./shared";

export function SalesSkeleton() {
  return (
    <div
      className="space-y-5"
      aria-busy="true"
      aria-label="جارٍ التحميل"
    >
      <Card className="p-4 space-y-3">
        <Skeleton className="h-11 w-full" />
        <div className="flex flex-wrap gap-4">
          <div className="space-y-2">
            <Skeleton className="h-3 w-12" />
            <div className="flex gap-1.5">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton
                  key={i}
                  className="h-8 w-16 rounded-lg"
                  style={{ animationDelay: `${i * 40}ms` }}
                />
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Skeleton className="h-3 w-12" />
            <div className="flex gap-1.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton
                  key={i}
                  className="h-8 w-16 rounded-lg"
                  style={{ animationDelay: `${120 + i * 40}ms` }}
                />
              ))}
            </div>
          </div>
        </div>
      </Card>

      <div className="flex items-center justify-between px-1">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-32" />
      </div>

      <div className="space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <SaleRowSkeleton
            key={i}
            inCard
            style={{ animationDelay: `${200 + i * 50}ms` }}
          />
        ))}
      </div>
    </div>
  );
}
