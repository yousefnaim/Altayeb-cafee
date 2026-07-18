import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { SaleRowSkeleton, StatCardSkeleton } from "./shared";

export function DashboardSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="جارٍ التحميل"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <StatCardSkeleton
            key={i}
            style={{ animationDelay: `${i * 60}ms` }}
          />
        ))}
      </div>

      <Skeleton
        className="h-16 w-full rounded-[calc(var(--radius)+4px)]"
        style={{ animationDelay: "240ms" }}
      />

      <Card style={{ animationDelay: "300ms" }}>
        <CardHeader className="flex items-center justify-between flex-row">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-4 w-16" />
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-border">
            {Array.from({ length: 6 }).map((_, i) => (
              <SaleRowSkeleton
                key={i}
                style={{ animationDelay: `${360 + i * 50}ms` }}
              />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
