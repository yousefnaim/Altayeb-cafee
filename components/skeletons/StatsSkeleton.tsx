import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatCardSkeleton } from "./shared";

export function StatsSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-label="جارٍ التحميل"
    >
      <div className="flex gap-1 bg-muted rounded-[var(--radius)] p-1 w-fit">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton
            key={i}
            className="h-9 w-20 rounded-lg"
            style={{ animationDelay: `${i * 40}ms` }}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <StatCardSkeleton
            key={i}
            style={{ animationDelay: `${80 + i * 50}ms` }}
          />
        ))}
      </div>

      <Card style={{ animationDelay: "280ms" }}>
        <CardHeader>
          <Skeleton className="h-5 w-36" />
        </CardHeader>
        <CardContent>
          <Skeleton className="w-full rounded-[var(--radius)]" style={{ height: 260 }} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card style={{ animationDelay: "340ms" }}>
          <CardHeader>
            <Skeleton className="h-5 w-40" />
          </CardHeader>
          <CardContent>
            <Skeleton className="w-full rounded-[var(--radius)]" style={{ height: 300 }} />
          </CardContent>
        </Card>
        <Card style={{ animationDelay: "400ms" }}>
          <CardHeader>
            <Skeleton className="h-5 w-36" />
          </CardHeader>
          <CardContent>
            <Skeleton className="w-full rounded-[var(--radius)]" style={{ height: 300 }} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
