import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";
import type { CSSProperties } from "react";

export function StatCardSkeleton({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <Card className={cn("p-5 flex items-center gap-4", className)} style={style}>
      <Skeleton className="w-12 h-12 rounded-xl shrink-0" />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-3.5 w-20" />
        <Skeleton className="h-7 w-28" />
      </div>
    </Card>
  );
}

export function SaleRowSkeleton({
  className,
  style,
  inCard = false,
}: {
  className?: string;
  style?: CSSProperties;
  inCard?: boolean;
}) {
  const row = (
    <div className={cn("flex items-center gap-3", !inCard && "py-3", className)}>
      <div className="flex -space-x-2 shrink-0">
        <Skeleton className="w-8 h-8 rounded-full" />
        <Skeleton className="w-8 h-8 rounded-full" />
        <Skeleton className="w-8 h-8 rounded-full" />
      </div>
      <div className="flex-1 min-w-0 space-y-1.5">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-3 w-36" />
      </div>
      <div className="text-left shrink-0 space-y-1.5 flex flex-col items-end">
        <Skeleton className="h-4 w-16" />
        <Skeleton className="h-5 w-14 rounded-full" />
      </div>
    </div>
  );

  if (inCard) {
    return (
      <Card className="p-3" style={style}>
        {row}
      </Card>
    );
  }

  return (
    <div style={style}>{row}</div>
  );
}
