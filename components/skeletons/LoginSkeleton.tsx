import { Skeleton } from "@/components/ui/Skeleton";

export function LoginSkeleton() {
  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-b from-[#faf6f6] to-[#f0e0e0]"
      aria-busy="true"
      aria-label="جارٍ التحميل"
    >
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-8">
          <Skeleton className="w-16 h-16 rounded-2xl mb-4" />
          <Skeleton className="h-7 w-36 mb-2" />
          <Skeleton className="h-4 w-48" />
        </div>

        <div className="bg-card rounded-[calc(var(--radius)+4px)] border border-border shadow-sm p-6 space-y-4">
          <div className="space-y-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-11 w-full" />
          </div>
          <Skeleton className="h-12 w-full" />
          <div className="flex justify-center">
            <Skeleton className="h-3 w-40" />
          </div>
        </div>
      </div>
    </div>
  );
}
