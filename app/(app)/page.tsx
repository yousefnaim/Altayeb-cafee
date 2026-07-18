"use client";

import { SaleDetailModal } from "@/components/SaleDetailModal";
import { StatCard } from "@/components/StatCard";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatMoney, formatDateTime } from "@/lib/format";
import {
  computeStats,
  outstandingDebtTotal,
} from "@/lib/stats";
import { useStore } from "@/lib/store";
import type { Sale } from "@/lib/types";
import {
  Award,
  HandCoins,
  PiggyBank,
  Receipt,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

function isToday(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export default function DashboardPage() {
  const { sales, products, categories, balances } = useStore();
  const [detail, setDetail] = useState<Sale | null>(null);

  const heldBalance = useMemo(
    () => +Object.values(balances).reduce((s, b) => s + b, 0).toFixed(2),
    [balances]
  );

  const todaySales = useMemo(
    () => sales.filter((s) => isToday(s.createdAt)),
    [sales]
  );
  const todayTotal = useMemo(
    () => +todaySales.reduce((s, x) => s + x.total, 0).toFixed(2),
    [todaySales]
  );
  const debt = useMemo(() => outstandingDebtTotal(sales), [sales]);
  const stats = useMemo(
    () => computeStats(sales, products, categories),
    [sales, products, categories]
  );
  const recent = useMemo(() => sales.slice(0, 6), [sales]);

  return (
    <div className="space-y-6">
      {/* كروت الإحصائيات السريعة */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard
          label="مبيعات اليوم"
          value={formatMoney(todayTotal)}
          icon={TrendingUp}
          tone="primary"
        />
        <StatCard
          label="عمليات اليوم"
          value={String(todaySales.length)}
          icon={Receipt}
          tone="success"
        />
        <StatCard
          label="إجمالي الديون"
          value={formatMoney(debt)}
          icon={HandCoins}
          tone="danger"
        />
        <StatCard
          label="الأرصدة المحفوظة"
          value={formatMoney(heldBalance)}
          icon={PiggyBank}
          tone="warning"
        />
        <StatCard
          label="الأكثر مبيعاً"
          value={stats.topProduct?.name ?? "—"}
          hint={
            stats.topProduct
              ? `${stats.topProduct.quantity} قطعة`
              : undefined
          }
          icon={Award}
          tone="warning"
        />
      </div>

      {/* زر بيع سريع */}
      <Link
        href="/sell"
        className="flex items-center justify-center gap-3 h-16 rounded-[calc(var(--radius)+4px)] bg-primary text-primary-foreground font-extrabold text-lg hover:bg-primary-hover transition-colors shadow-sm"
      >
        <ShoppingCart size={24} />
        بدء عملية بيع جديدة
      </Link>

      {/* آخر العمليات */}
      <Card>
        <CardHeader className="flex items-center justify-between flex-row">
          <CardTitle>آخر العمليات</CardTitle>
          <Link
            href="/sales"
            className="text-sm text-primary font-semibold hover:underline"
          >
            عرض الكل
          </Link>
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <p className="text-muted-foreground text-center py-8">
              ما في عمليات بعد
            </p>
          ) : (
            <div className="divide-y divide-border">
              {recent.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setDetail(s)}
                  className="flex w-full items-center gap-3 py-3 first:pt-0 last:pb-0 text-right hover:bg-muted/50 -mx-1 px-1 rounded-lg transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-bold truncate">
                      {s.customerName || "زبون عابر"}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatDateTime(s.createdAt)} · {s.items.length} أصناف
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <div className="font-extrabold">{formatMoney(s.total)}</div>
                    {s.paymentStatus === "paid" ? (
                      <Badge tone="success">مدفوع</Badge>
                    ) : (
                      <Badge tone="danger">دين</Badge>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <SaleDetailModal sale={detail} onClose={() => setDetail(null)} />
    </div>
  );
}
