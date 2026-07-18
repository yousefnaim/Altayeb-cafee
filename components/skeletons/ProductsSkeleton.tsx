import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import type { CSSProperties } from "react";

function ProductCardSkeleton({ style }: { style?: CSSProperties }) {
  return (
    <Card className="p-3 flex items-center gap-3" style={style}>
      <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
      <div className="flex-1 min-w-0 space-y-1.5">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-3.5 w-16" />
      </div>
      <Skeleton className="w-8 h-8 rounded-lg shrink-0" />
      <Skeleton className="w-8 h-8 rounded-lg shrink-0" />
    </Card>
  );
}

export function ProductsSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="جارٍ التحميل"
    >
      <div className="flex gap-2 flex-wrap items-center">
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-10 w-36" />
        <div className="flex-1" />
        <Skeleton className="h-4 w-28" />
      </div>

      {Array.from({ length: 2 }).map((_, section) => (
        <div key={section}>
          <div className="flex items-center gap-2 mb-3">
            <Skeleton className="w-8 h-8 rounded-lg" />
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-5 w-8 rounded-full" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <ProductCardSkeleton
                key={i}
                style={{
                  animationDelay: `${section * 180 + i * 50}ms`,
                }}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
