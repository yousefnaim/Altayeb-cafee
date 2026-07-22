"use client";

import { ExportButton } from "@/components/ExportButton";
import { Pagination } from "@/components/Pagination";
import { SaleDetailModal } from "@/components/SaleDetailModal";
import { PaymentMethodBadge } from "@/components/PaymentMethodBadge";
import { SaleRowSkeleton } from "@/components/skeletons/shared";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { singlePaymentMethod } from "@/lib/cash-payments";
import { formatDateTime, formatMoney } from "@/lib/format";
import { PAYMENT_METHODS } from "@/lib/payment-method";
import type { PaymentMethod, PaymentStatus, Sale } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

type StatusFilter = "all" | PaymentStatus;
type RangeFilter = "all" | "today" | "7" | "30";
type MethodFilter = "all" | PaymentMethod;

const methodOptions: MethodFilter[] = [
  "all",
  ...PAYMENT_METHODS.map((m) => m.value),
];
const methodLabels: Record<MethodFilter, string> = {
  all: "الكل",
  ...(Object.fromEntries(
    PAYMENT_METHODS.map((m) => [m.value, m.label])
  ) as Record<PaymentMethod, string>),
};

const rangeLabels: Record<RangeFilter, string> = {
  all: "الكل",
  today: "اليوم",
  "7": "٧ أيام",
  "30": "٣٠ يوم",
};
const statusLabels: Record<StatusFilter, string> = {
  all: "الكل",
  paid: "مدفوع",
  debt: "دين",
};

const PAGE_SIZE = 20;

interface SalesPageResponse {
  items: Sale[];
  total: number;
  pages: number;
  totalSum: number;
}

export default function SalesPage() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [range, setRange] = useState<RangeFilter>("all");
  const [method, setMethod] = useState<MethodFilter>("all");
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<Sale | null>(null);
  const [filtered, setFiltered] = useState<Sale[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [sum, setSum] = useState(0);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const refetch = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  // إرجاع لأول صفحة عند تغيير أي فلتر
  function changeStatus(s: StatusFilter) {
    setStatus(s);
    setPage(1);
  }
  function changeRange(r: RangeFilter) {
    setRange(r);
    setPage(1);
  }
  function changeMethod(m: MethodFilter) {
    setMethod(m);
    setPage(1);
  }
  function changeSearch(v: string) {
    setSearch(v);
    setPage(1);
  }

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("q", debouncedSearch);
    if (status !== "all") params.set("status", status);
    if (range !== "all") params.set("range", range);
    if (method !== "all") params.set("method", method);
    params.set("page", String(page));
    params.set("limit", String(PAGE_SIZE));

    setLoading(true);
    fetch(`/api/sales?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("فشل تحميل المبيعات");
        return res.json() as Promise<SalesPageResponse>;
      })
      .then((data) => {
        if (cancelled) return;
        setFiltered(Array.isArray(data.items) ? data.items : []);
        setTotal(data.total ?? 0);
        setPages(data.pages ?? 1);
        setSum(data.totalSum ?? 0);
      })
      .catch(() => {
        if (cancelled) return;
        setFiltered([]);
        setTotal(0);
        setPages(1);
        setSum(0);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, status, range, method, page, reloadKey]);

  const exportParams = useMemo(() => {
    const p: Record<string, string> = {};
    if (debouncedSearch) p.q = debouncedSearch;
    if (status !== "all") p.status = status;
    if (range !== "all") p.range = range;
    if (method !== "all") p.method = method;
    return p;
  }, [debouncedSearch, status, range, method]);

  return (
    <div className="space-y-5">
      {/* شريط علوي: تصدير */}
      <div className="flex justify-end">
        <ExportButton type="sales" params={exportParams} />
      </div>

      {/* الفلاتر */}
      <Card className="p-4 space-y-3">
        <div className="relative">
          <Search
            size={18}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={search}
            onChange={(e) => changeSearch(e.target.value)}
            placeholder="ابحث باسم الزبون…"
            className="pr-11"
          />
        </div>
        <div className="flex flex-wrap gap-4">
          <FilterGroup
            label="الحالة"
            options={["all", "paid", "debt"] as StatusFilter[]}
            value={status}
            onChange={changeStatus}
            render={(o) => statusLabels[o]}
          />
          <FilterGroup
            label="الفترة"
            options={["all", "today", "7", "30"] as RangeFilter[]}
            value={range}
            onChange={changeRange}
            render={(o) => rangeLabels[o]}
          />
          <FilterGroup
            label="طريقة الدفع"
            options={methodOptions}
            value={method}
            onChange={changeMethod}
            render={(o) => methodLabels[o]}
          />
        </div>
      </Card>

      {/* ملخص النتائج */}
      <div className="flex items-center justify-between px-1">
        <span className="text-muted-foreground font-semibold">
          {loading ? "…" : `${total} عملية`}
        </span>
        <span className="font-extrabold text-foreground">
          الإجمالي: {loading ? "…" : formatMoney(sum)}
        </span>
      </div>

      {/* القائمة */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <SaleRowSkeleton key={i} inCard />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-12 text-center text-muted-foreground">
          ما في عمليات مطابقة للفلاتر
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((s, i) => (
            <Card
              key={s.id}
              className="p-3 flex items-center gap-3 cursor-pointer hover:border-primary transition-colors"
              onClick={() => setDetail(s)}
            >
              <span className="text-sm font-bold text-muted-foreground tabular-nums w-7 shrink-0 text-center">
                {(page - 1) * PAGE_SIZE + i + 1}
              </span>
              <div className="flex-1 min-w-0">
                <div className="font-bold truncate">
                  {s.customerName || "زبون عابر"}
                </div>
                <div className="text-xs text-muted-foreground">
                  {formatDateTime(s.createdAt)}
                </div>
              </div>
              <div className="text-left shrink-0 flex flex-col items-end gap-1">
                <div className="font-extrabold">{formatMoney(s.total)}</div>
                <div className="flex items-center gap-1 flex-wrap justify-end">
                  {s.paymentStatus === "paid" ? (
                    <Badge tone="success">مدفوع</Badge>
                  ) : (
                    <Badge tone="danger">دين</Badge>
                  )}
                  {(() => {
                    const method = singlePaymentMethod(s);
                    if (method) {
                      return <PaymentMethodBadge method={method} />;
                    }
                    if ((s.cashPayments?.length ?? 0) > 1) {
                      return (
                        <Badge tone="neutral">{s.cashPayments!.length} دفعات</Badge>
                      );
                    }
                    return null;
                  })()}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {!loading && (
        <Pagination page={page} pages={pages} onChange={setPage} />
      )}

      <SaleDetailModal
        sale={detail}
        onClose={() => setDetail(null)}
        onChanged={refetch}
      />
    </div>
  );
}

function FilterGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  render,
}: {
  label: string;
  options: T[];
  value: T;
  onChange: (v: T) => void;
  render: (o: T) => string;
}) {
  return (
    <div>
      <div className="text-xs font-semibold text-muted-foreground mb-1.5">
        {label}
      </div>
      <div className="flex gap-1 bg-muted rounded-[var(--radius)] p-1">
        {options.map((o) => (
          <button
            key={o}
            onClick={() => onChange(o)}
            className={cn(
              "px-3 h-8 rounded-lg text-sm font-semibold transition-all",
              value === o
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {render(o)}
          </button>
        ))}
      </div>
    </div>
  );
}
