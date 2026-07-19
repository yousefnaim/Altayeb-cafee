"use client";

import { ExportButton } from "@/components/ExportButton";
import { StatCard } from "@/components/StatCard";
import { StatCardSkeleton } from "@/components/skeletons/shared";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { formatMoney, formatNumber } from "@/lib/format";
import { sumPurchaseCost } from "@/lib/inventory-stats";
import { PAYMENT_METHODS } from "@/lib/payment-method";
import { PaymentMethodBadge, PaymentMethodLogo } from "@/components/PaymentMethodBadge";
import { computeStats, mergeProductStats } from "@/lib/stats";
import { useStore } from "@/lib/store";
import type { Purchase, Sale } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  ArrowDownToLine,
  Banknote,
  Clock,
  HandCoins,
  Package,
  PiggyBank,
  Wallet,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const CHART_COLORS = [
  "#b91c1c",
  "#e11d48",
  "#dc2626",
  "#f97316",
  "#db2777",
  "#9f1239",
  "#ea580c",
  "#fb7185",
];

type Range = "today" | "7" | "30" | "all";
const rangeLabels: Record<Range, string> = {
  today: "اليوم",
  "7": "آخر ٧ أيام",
  "30": "آخر ٣٠ يوم",
  all: "كل الوقت",
};

export default function StatsPage() {
  const { products, categories } = useStore();
  const [range, setRange] = useState<Range>("today");
  const [filteredSales, setFilteredSales] = useState<Sale[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (range !== "all") params.set("range", range);

    setLoading(true);
    const qs = params.toString();
    const suffix = qs ? `?${qs}` : "";

    Promise.all([
      fetch(`/api/sales${suffix}`).then(async (res) => {
        if (!res.ok) throw new Error("فشل تحميل المبيعات");
        return res.json() as Promise<Sale[]>;
      }),
      fetch(`/api/purchases${suffix}`).then(async (res) => {
        if (!res.ok) throw new Error("فشل تحميل المشتريات");
        return res.json() as Promise<Purchase[]>;
      }),
    ])
      .then(([salesData, purchasesData]) => {
        if (cancelled) return;
        setFilteredSales(Array.isArray(salesData) ? salesData : []);
        setPurchases(Array.isArray(purchasesData) ? purchasesData : []);
      })
      .catch(() => {
        if (cancelled) return;
        setFilteredSales([]);
        setPurchases([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [range]);

  const totalPurchases = useMemo(
    () => sumPurchaseCost(purchases),
    [purchases]
  );

  // عمليات الفترة مرتّبة بالأحدث (لعرض وقت البيع وشو انباع)
  const periodSales = useMemo(
    () =>
      [...filteredSales].sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
    [filteredSales]
  );

  const stats = useMemo(
    () => computeStats(filteredSales, products, categories),
    [filteredSales, products, categories]
  );

  const allProductStats = useMemo(
    () => mergeProductStats(products, stats.perProduct),
    [products, stats.perProduct]
  );

  const topProducts = stats.perProduct.slice(0, 8);

  return (
    <div className="space-y-6">
      {/* فلتر الفترة + تصدير */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 bg-muted rounded-[var(--radius)] p-1 w-fit">
          {(["today", "7", "30", "all"] as Range[]).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={cn(
                "px-4 h-9 rounded-lg text-sm font-semibold transition-all",
                range === r
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {rangeLabels[r]}
            </button>
          ))}
        </div>
        <ExportButton
          type="stats"
          params={range !== "all" ? { range } : undefined}
        />
      </div>

      {/* الكروت */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <StatCardSkeleton key={i} />
          ))}
        </div>
      ) : (
      <>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <StatCard
          label="إجمالي المبيعات"
          value={formatMoney(stats.totalAll)}
          hint={`${stats.salesCount} عملية`}
          icon={Wallet}
          tone="primary"
        />
        <StatCard
          label="إجمالي المشتريات"
          value={formatMoney(totalPurchases)}
          hint={`${purchases.length} وارد`}
          icon={ArrowDownToLine}
          tone="warning"
        />
        <StatCard
          label="المحصّل (مدفوع)"
          value={formatMoney(stats.totalPaid)}
          hint={
            stats.fromWallet > 0
              ? `منها ${formatMoney(stats.fromWallet)} من الأرصدة`
              : undefined
          }
          icon={Banknote}
          tone="success"
        />
        <StatCard
          label="مسحوب من الأرصدة"
          value={formatMoney(stats.fromWallet)}
          icon={PiggyBank}
          tone="primary"
        />
        <StatCard
          label="ديون الفترة"
          value={formatMoney(stats.totalDebt)}
          icon={HandCoins}
          tone="danger"
        />
        <StatCard
          label="القطع المباعة"
          value={formatNumber(stats.itemsCount)}
          icon={Package}
          tone="warning"
        />
      </div>

      {/* التحصيل حسب طريقة الدفع */}
      <Card>
        <CardHeader>
          <CardTitle>التحصيل حسب طريقة الدفع</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {PAYMENT_METHODS.map((m) => {
              const s = stats.byMethod[m.value];
              return (
                <div
                  key={m.value}
                  className="rounded-[var(--radius)] border border-border p-3 text-center"
                  style={{ background: `${m.color}0d` }}
                >
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center mx-auto mb-2"
                    style={{ background: `${m.color}1a` }}
                  >
                    <PaymentMethodLogo meta={m} size={24} />
                  </div>
                  <div className="text-sm font-bold text-foreground">
                    {m.label}
                  </div>
                  <div
                    className="text-2xl font-extrabold tabular-nums leading-tight mt-1"
                    style={{ color: m.color }}
                  >
                    {formatNumber(s.count)}
                  </div>
                  <div className="text-xs text-muted-foreground">عملية</div>
                  <div className="text-sm font-bold text-foreground mt-1 tabular-nums">
                    {formatMoney(s.total)}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {stats.salesCount === 0 ? (
        <Card className="p-12 text-center text-muted-foreground">
          ما في مبيعات في هالفترة
        </Card>
      ) : (
        <>
          {/* المبيعات عبر الوقت */}
          {stats.overTime.length > 1 && (
            <Card>
              <CardHeader>
                <CardTitle>المبيعات عبر الأيام</CardTitle>
              </CardHeader>
              <CardContent>
                <div style={{ width: "100%", height: 260 }} dir="ltr">
                  <ResponsiveContainer>
                    <AreaChart
                      data={stats.overTime}
                      margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#b91c1c" stopOpacity={0.35} />
                          <stop offset="100%" stopColor="#b91c1c" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 12, fill: "#7a5a5a" }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 12, fill: "#7a5a5a" }}
                        tickLine={false}
                        axisLine={false}
                        width={40}
                      />
                      <Tooltip
                        formatter={(v) => [formatMoney(Number(v)), "المبيعات"]}
                        contentStyle={tooltipStyle}
                      />
                      <Area
                        type="monotone"
                        dataKey="total"
                        stroke="#b91c1c"
                        strokeWidth={2.5}
                        fill="url(#g)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* الأكثر مبيعاً (bar) */}
            <Card>
              <CardHeader>
                <CardTitle>الأكثر مبيعاً (بالكمية)</CardTitle>
              </CardHeader>
              <CardContent>
                <div style={{ width: "100%", height: 300 }} dir="ltr">
                  <ResponsiveContainer>
                    <BarChart
                      data={topProducts}
                      layout="vertical"
                      margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                    >
                      <XAxis type="number" hide />
                      <YAxis
                        type="category"
                        dataKey="name"
                        tick={{ fontSize: 12, fill: "#291515" }}
                        tickLine={false}
                        axisLine={false}
                        width={80}
                        orientation="right"
                      />
                      <Tooltip
                        formatter={(v) => [`${Number(v)} قطعة`, "الكمية"]}
                        contentStyle={tooltipStyle}
                        cursor={{ fill: "#f5eeee" }}
                      />
                      <Bar dataKey="quantity" radius={[0, 6, 6, 0]} fill="#b91c1c">
                        {topProducts.map((_, i) => (
                          <Cell
                            key={i}
                            fill={CHART_COLORS[i % CHART_COLORS.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* المبيعات حسب الفئة (pie) */}
            <Card>
              <CardHeader>
                <CardTitle>المبيعات حسب الفئة</CardTitle>
              </CardHeader>
              <CardContent>
                <div style={{ width: "100%", height: 300 }} dir="ltr">
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie
                        data={stats.perCategory}
                        dataKey="revenue"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={2}
                      >
                        {stats.perCategory.map((_, i) => (
                          <Cell
                            key={i}
                            fill={CHART_COLORS[i % CHART_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v, n) => [formatMoney(Number(v)), n]}
                        contentStyle={tooltipStyle}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                {/* مفتاح الألوان */}
                <div className="flex flex-wrap gap-x-4 gap-y-2 justify-center mt-2">
                  {stats.perCategory.map((c, i) => (
                    <div key={c.categoryId} className="flex items-center gap-1.5 text-sm">
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{
                          background: CHART_COLORS[i % CHART_COLORS.length],
                        }}
                      />
                      <span className="font-semibold">{c.name}</span>
                      <span className="text-muted-foreground">
                        {formatMoney(c.revenue)}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </>
      )}

          {/* جدول تفصيلي لكل منتج — يظهر دائماً حتى لو الكمية ٠ */}
          <Card>
            <CardHeader>
              <CardTitle>تفصيل مبيعات كل منتج</CardTitle>
            </CardHeader>
            <CardContent>
              {allProductStats.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">
                  ما في منتجات لعرضها
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right">
                    <thead>
                      <tr className="text-sm text-muted-foreground border-b border-border">
                        <th className="pb-2 font-semibold w-8">#</th>
                        <th className="pb-2 font-semibold">المنتج</th>
                        <th className="pb-2 font-semibold">الكمية المباعة</th>
                        <th className="pb-2 font-semibold">الإيراد</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {allProductStats.map((p, i) => (
                        <tr key={p.productId}>
                          <td className="py-2.5 text-sm font-bold text-muted-foreground tabular-nums">
                            {i + 1}
                          </td>
                          <td className="py-2.5 font-semibold">
                            {p.name}
                          </td>
                          <td className="py-2.5">
                            <span
                              className={cn(
                                "font-extrabold tabular-nums",
                                p.quantity > 0
                                  ? "text-primary"
                                  : "text-muted-foreground"
                              )}
                            >
                              {formatNumber(p.quantity)}
                            </span>
                            <span className="text-sm text-muted-foreground mr-1.5">
                              قطعة
                            </span>
                          </td>
                          <td className="py-2.5 font-bold text-primary">
                            {p.revenue > 0 ? formatMoney(p.revenue) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

      {stats.salesCount > 0 && (
          <Card>
            <CardHeader className="flex items-center justify-between flex-row">
              <CardTitle>عمليات الفترة</CardTitle>
              <span className="text-sm text-muted-foreground font-semibold flex items-center gap-1">
                <Clock size={15} /> وقت البيع
              </span>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {periodSales.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-start gap-3 bg-muted/40 rounded-[var(--radius)] p-3"
                  >
                    {/* الوقت */}
                    <div className="text-center shrink-0 w-20">
                      <div className="text-sm font-extrabold text-foreground">
                        {new Date(s.createdAt).toLocaleTimeString("en-US", {
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: true,
                        })}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {new Date(s.createdAt).toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "2-digit",
                        })}
                      </div>
                    </div>

                    {/* المنتجات */}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap gap-1.5 mb-1">
                        {s.items.map((it, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 bg-card border border-border rounded-full px-2 py-0.5 text-xs font-semibold"
                          >
                            {it.name}
                            <span className="text-muted-foreground">
                              ×{it.quantity}
                            </span>
                          </span>
                        ))}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {s.customerName || "زبون عابر"}
                      </div>
                    </div>

                    {/* الإجمالي + الحالة */}
                    <div className="text-left shrink-0 flex flex-col items-end gap-1">
                      <div className="font-extrabold text-sm">
                        {formatMoney(s.total)}
                      </div>
                      {s.paymentStatus === "paid" ? (
                        <Badge tone="success">مدفوع</Badge>
                      ) : (
                        <Badge tone="danger">دين</Badge>
                      )}
                      {s.paymentMethod && (
                        <PaymentMethodBadge method={s.paymentMethod} />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
      )}
      </>
      )}
    </div>
  );
}

const tooltipStyle = {
  borderRadius: 12,
  border: "1px solid #efe2e2",
  fontFamily: "inherit",
  fontSize: 13,
  boxShadow: "0 4px 14px rgba(60,20,20,0.1)",
} as const;
