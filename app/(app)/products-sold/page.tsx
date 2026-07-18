"use client";

import { ExportButton } from "@/components/ExportButton";
import { StatCard } from "@/components/StatCard";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { formatDate, formatMoney, formatNumber } from "@/lib/format";
import { getProductBuyers, type StatsRange } from "@/lib/stats";
import type { Sale } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  ChevronDown,
  Package,
  Search,
  ShoppingBag,
  User,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

const rangeLabels: Record<StatsRange, string> = {
  today: "اليوم",
  "7": "الأسبوع",
  "30": "الشهر",
  all: "الكل",
};

export default function ProductsSoldPage() {
  const [range, setRange] = useState<StatsRange>("today");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);

  // جلب مبيعات الفترة من السيرفر عند تغيير الفلتر
  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (range !== "all") params.set("range", range);
    const qs = params.toString();

    setLoading(true);
    fetch(`/api/sales${qs ? `?${qs}` : ""}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("فشل تحميل المبيعات");
        return res.json() as Promise<Sale[]>;
      })
      .then((data) => {
        if (!cancelled) setSales(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setSales([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [range]);

  const products = useMemo(() => getProductBuyers(sales), [sales]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q));
  }, [products, query]);

  const totalItems = useMemo(
    () => products.reduce((s, p) => s + p.totalQty, 0),
    [products]
  );

  return (
    <div className="space-y-6">
      {/* ملخص */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard
          label="أصناف انباعت"
          value={String(products.length)}
          icon={Package}
          tone="primary"
        />
        <StatCard
          label="إجمالي القطع المباعة"
          value={formatNumber(totalItems)}
          icon={ShoppingBag}
          tone="success"
        />
      </div>

      {/* فلتر الفترة + بحث */}
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div className="flex gap-1 bg-muted rounded-[var(--radius)] p-1 w-fit">
          {(["today", "7", "30", "all"] as StatsRange[]).map((r) => (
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
        <div className="flex items-center gap-3 flex-1 justify-end">
          <div className="relative flex-1 min-w-[160px] max-w-xs">
            <Search
              size={18}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث عن منتج…"
              className="pr-11"
            />
          </div>
          <ExportButton
            type="products"
            params={range !== "all" ? { range } : undefined}
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-muted animate-pulse shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-32 bg-muted rounded animate-pulse" />
                <div className="h-3 w-40 bg-muted rounded animate-pulse" />
              </div>
              <div className="h-6 w-16 bg-muted rounded animate-pulse" />
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-12 text-center">
          <div className="text-5xl mb-3">📦</div>
          <p className="text-lg font-bold text-foreground">
            ما في مبيعات بهالفترة
          </p>
          <p className="text-muted-foreground">
            بدّل الفترة أو سجّل بيع جديد
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((p, i) => {
            const isOpen = expanded === p.productId;
            return (
              <Card key={p.productId} className="overflow-hidden">
                {/* رأس البطاقة */}
                <div className="p-4 flex items-center gap-4 flex-wrap">
                  <span className="text-sm font-bold text-muted-foreground tabular-nums w-7 shrink-0 text-center">
                    {i + 1}
                  </span>
                  <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Package size={22} />
                  </div>
                  <div className="flex-1 min-w-[140px]">
                    <div className="font-extrabold text-lg text-foreground">
                      {p.name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {p.buyers.length} مشترٍ · إيراد {formatMoney(p.revenue)}
                    </div>
                  </div>
                  <div className="text-left">
                    <div className="text-xs text-muted-foreground">
                      الكمية المباعة
                    </div>
                    <div className="text-xl font-extrabold text-primary tabular-nums">
                      {formatNumber(p.totalQty)}{" "}
                      <span className="text-sm font-semibold text-muted-foreground">
                        قطعة
                      </span>
                    </div>
                  </div>
                </div>

                {/* زر التفاصيل */}
                <button
                  onClick={() =>
                    setExpanded(isOpen ? null : p.productId)
                  }
                  className="w-full flex items-center justify-center gap-1 py-2 border-t border-border text-sm font-semibold text-muted-foreground hover:bg-muted transition-colors"
                >
                  مين اشتراه؟
                  <ChevronDown
                    size={16}
                    className={
                      isOpen
                        ? "rotate-180 transition-transform"
                        : "transition-transform"
                    }
                  />
                </button>

                {/* قائمة المشترين */}
                {isOpen && (
                  <div className="border-t border-border bg-muted/30 p-4 space-y-2 animate-fade-in">
                    {p.buyers.map((b, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-3 bg-card rounded-[var(--radius)] border border-border p-3"
                      >
                        <div className="w-9 h-9 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                          <User size={16} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-bold text-sm truncate">
                            {b.customerName}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            آخر شراء {formatDate(b.lastDate)}
                          </div>
                        </div>
                        <div className="text-left shrink-0">
                          <div className="font-extrabold text-primary tabular-nums">
                            ×{formatNumber(b.quantity)}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {formatMoney(b.revenue)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
