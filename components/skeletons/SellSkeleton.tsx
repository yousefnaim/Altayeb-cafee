import { Skeleton } from "@/components/ui/Skeleton";

export function SellSkeleton() {
  return (
    <div
      className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-6"
      aria-busy="true"
      aria-label="جارٍ التحميل"
    >
      <div>
        <Skeleton className="h-11 w-full mb-4" />

        <div className="flex gap-2 overflow-hidden pb-2 mb-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton
              key={i}
              className="h-10 w-24 shrink-0 rounded-full"
              style={{ animationDelay: `${i * 40}ms` }}
            />
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="bg-card border border-border rounded-[var(--radius)] p-3 flex flex-col items-center gap-2"
              style={{ animationDelay: `${80 + i * 40}ms` }}
            >
              <Skeleton className="w-12 h-12 rounded-xl" />
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="h-4 w-14 mt-1" />
            </div>
          ))}
        </div>
      </div>

      <div className="xl:sticky xl:top-24 xl:self-start">
        <div className="bg-card border border-border rounded-[calc(var(--radius)+4px)] shadow-sm flex flex-col">
          <div className="flex items-center justify-between p-4 border-b border-border">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-4 w-12" />
          </div>

          <div className="flex-1 p-3 space-y-2 min-h-[120px]">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-2 bg-muted/50 rounded-[var(--radius)] p-2"
                style={{ animationDelay: `${200 + i * 50}ms` }}
              >
                <Skeleton className="w-8 h-8 rounded-lg shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-20" />
                  <Skeleton className="h-3 w-14" />
                </div>
                <Skeleton className="h-7 w-20 rounded-lg" />
                <Skeleton className="h-4 w-12" />
              </div>
            ))}
          </div>

          <div className="border-t border-border p-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
            </div>
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-11 w-full" />
            <div className="flex items-center justify-between pt-1">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-7 w-24" />
            </div>
            <Skeleton className="h-12 w-full rounded-[var(--radius)]" />
          </div>
        </div>
      </div>
    </div>
  );
}
