"use client";

import { AddCustomerModal } from "@/components/AddCustomerModal";
import { CustomerEditModal } from "@/components/CustomerEditModal";
import { DepositModal } from "@/components/DepositModal";
import { ExportButton } from "@/components/ExportButton";
import { Pagination } from "@/components/Pagination";
import { StatCard } from "@/components/StatCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import type { StatsRange } from "@/lib/stats";
import { useStore } from "@/lib/store";
import type { Sale } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  ChevronDown,
  PenLine,
  PiggyBank,
  Phone,
  Search,
  ShoppingBag,
  Trash2,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

const PAGE_SIZE = 15;

const rangeLabels: Record<StatsRange, string> = {
  today: "اليوم",
  "7": "الأسبوع",
  "30": "الشهر",
  all: "الكل",
};

interface CustomerRow {
  customerId: string | null;
  customerName: string;
  totalSpent: number;
  totalPaid: number;
  outstandingDebt: number;
  balance: number;
  salesCount: number;
  lastDate: string | null;
}

interface SummaryResponse {
  items: CustomerRow[];
  total: number;
  pages: number;
  grandTotal: number;
  grandHeldBalance: number;
}

/** تجميع المنتجات (اسم → كمية) من فواتير زبون */
function productLines(sales: Sale[]) {
  const map = new Map<string, number>();
  for (const s of sales)
    for (const it of s.items)
      map.set(it.name, (map.get(it.name) ?? 0) + it.quantity);
  return [...map.entries()]
    .map(([name, quantity]) => ({ name, quantity }))
    .sort((a, b) => b.quantity - a.quantity);
}

export default function CustomersPage() {
  const { customers, deleteCustomer } = useStore();
  const toast = useToast();

  const [range, setRange] = useState<StatsRange>("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState<CustomerRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [grandTotal, setGrandTotal] = useState(0);
  const [grandHeldBalance, setGrandHeldBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);

  const [expanded, setExpanded] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, Sale[]>>({});
  const [detailLoading, setDetailLoading] = useState<string | null>(null);

  // زبون يُشحن/يُعدّل رصيده حالياً
  const [depositTarget, setDepositTarget] = useState<{
    id: string;
    name: string;
    balance: number;
    debt: number;
  } | null>(null);

  // زبون يُعدّل اسمه/تلفونه/رصيده حالياً
  const [editTarget, setEditTarget] = useState<{
    id: string;
    name: string;
    phone?: string;
    balance: number;
  } | null>(null);

  // إضافة زبون / حذف زبون
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
    salesCount: number;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteCustomer(deleteTarget.id);
      toast(`تم حذف ${deleteTarget.name}`, "success");
      setDeleteTarget(null);
      setRefreshTick((t) => t + 1);
    } catch (e) {
      toast(e instanceof Error ? e.message : "تعذّر الحذف", "error");
    } finally {
      setDeleting(false);
    }
  }

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  // جلب ملخّص الزبائن (مُجمّع + مُرقّم) من السيرفر
  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE),
    });
    if (range !== "all") params.set("range", range);
    if (debouncedSearch) params.set("q", debouncedSearch);

    setLoading(true);
    fetch(`/api/customers/summary?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("فشل تحميل الزبائن");
        return res.json() as Promise<SummaryResponse>;
      })
      .then((data) => {
        if (cancelled) return;
        setRows(Array.isArray(data.items) ? data.items : []);
        setTotal(data.total ?? 0);
        setPages(data.pages ?? 1);
        setGrandTotal(data.grandTotal ?? 0);
        setGrandHeldBalance(data.grandHeldBalance ?? 0);
      })
      .catch(() => {
        if (cancelled) return;
        setRows([]);
        setTotal(0);
        setPages(1);
        setGrandTotal(0);
        setGrandHeldBalance(0);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [range, debouncedSearch, page, refreshTick]);

  function changeRange(r: StatsRange) {
    setRange(r);
    setPage(1);
    setExpanded(null);
  }
  function changeSearch(v: string) {
    setSearch(v);
    setPage(1);
    setExpanded(null);
  }

  function phoneOf(customerId: string | null) {
    if (!customerId) return undefined;
    return customers.find((c) => c.id === customerId)?.phone;
  }

  // تحميل تفاصيل فواتير الزبون عند التوسيع (مرة وحدة، مع كاش)
  const toggleExpand = useCallback(
    async (row: CustomerRow) => {
      const key = row.customerId ?? row.customerName;
      if (expanded === key) {
        setExpanded(null);
        return;
      }
      setExpanded(key);
      if (details[key]) return;

      setDetailLoading(key);
      const params = new URLSearchParams();
      if (row.customerId) params.set("customerId", row.customerId);
      else params.set("q", row.customerName);
      try {
        const res = await fetch(`/api/sales?${params.toString()}`);
        const data = (await res.json()) as Sale[];
        setDetails((prev) => ({
          ...prev,
          [key]: Array.isArray(data) ? data : [],
        }));
      } catch {
        setDetails((prev) => ({ ...prev, [key]: [] }));
      } finally {
        setDetailLoading(null);
      }
    },
    [expanded, details]
  );

  const exportParams = useMemo(() => {
    const p: Record<string, string> = {};
    if (range !== "all") p.range = range;
    return p;
  }, [range]);

  return (
    <div className="space-y-6">
      {/* ملخص */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label="عدد الزبائن"
          value={String(total)}
          icon={Users}
          tone="primary"
        />
        <StatCard
          label="إجمالي مشترياتهم"
          value={formatMoney(grandTotal)}
          icon={ShoppingBag}
          tone="success"
        />
        <StatCard
          label="الأرصدة المحفوظة"
          value={formatMoney(grandHeldBalance)}
          icon={PiggyBank}
          tone="warning"
        />
      </div>

      {/* فلتر الفترة + بحث + تصدير */}
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div className="flex gap-1 bg-muted rounded-[var(--radius)] p-1 w-fit">
          {(["today", "7", "30", "all"] as StatsRange[]).map((r) => (
            <button
              key={r}
              onClick={() => changeRange(r)}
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
              value={search}
              onChange={(e) => changeSearch(e.target.value)}
              placeholder="ابحث عن زبون…"
              className="pr-11"
            />
          </div>
          <Button onClick={() => setAddOpen(true)}>
            <UserPlus size={18} /> إضافة زبون
          </Button>
          <ExportButton type="customers" params={exportParams} />
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} className="p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-muted animate-pulse shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-32 bg-muted rounded animate-pulse" />
                <div className="h-3 w-44 bg-muted rounded animate-pulse" />
              </div>
              <div className="h-6 w-20 bg-muted rounded animate-pulse" />
            </Card>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <Card className="p-12 text-center">
          <div className="text-5xl mb-3">👤</div>
          <p className="text-lg font-bold text-foreground">
            {debouncedSearch ? "ما في نتائج" : "ما في زبائن بعد"}
          </p>
          <p className="text-muted-foreground">
            {debouncedSearch
              ? "جرّب اسم تاني"
              : "اضغط «إضافة زبون» أو سجّل بيع باسم زبون"}
          </p>
        </Card>
      ) : (
        <>
          <div className="space-y-3">
            {rows.map((c, i) => {
              const key = c.customerId ?? c.customerName;
              const isOpen = expanded === key;
              const phone = phoneOf(c.customerId);
              const detailSales = details[key];
              return (
                <Card key={key} className="overflow-hidden">
                  {/* رأس البطاقة */}
                  <div className="p-4 flex items-center gap-4 flex-wrap">
                    <span className="text-sm font-bold text-muted-foreground tabular-nums w-7 shrink-0 text-center">
                      {(page - 1) * PAGE_SIZE + i + 1}
                    </span>
                    <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xl font-extrabold shrink-0">
                      {c.customerName.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-[140px]">
                      <div className="font-extrabold text-lg text-foreground">
                        {c.customerName}
                      </div>
                      <div className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                        <span>{c.salesCount} فاتورة</span>
                        {c.lastDate && (
                          <>
                            <span>·</span>
                            <span>آخر زيارة {formatDate(c.lastDate)}</span>
                          </>
                        )}
                        {phone && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <Phone size={12} /> {phone}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="text-left">
                      <div className="text-xs text-muted-foreground">
                        إجمالي المشتريات
                      </div>
                      <div className="text-xl font-extrabold text-foreground">
                        {formatMoney(c.totalSpent)}
                      </div>
                    </div>
                    {c.balance > 0 && (
                      <div className="flex items-center gap-1.5 bg-success-bg text-success rounded-[var(--radius)] px-3 py-2 shrink-0">
                        <PiggyBank size={16} />
                        <div className="leading-tight">
                          <div className="text-[10px] font-semibold">رصيد</div>
                          <div className="font-extrabold text-sm">
                            {formatMoney(c.balance)}
                          </div>
                        </div>
                      </div>
                    )}
                    {c.outstandingDebt > 0 && (
                      <div className="flex items-center gap-1.5 bg-danger-bg text-danger rounded-[var(--radius)] px-3 py-2 shrink-0">
                        <Wallet size={16} />
                        <div className="leading-tight">
                          <div className="text-[10px] font-semibold">
                            دين متبقّي
                          </div>
                          <div className="font-extrabold text-sm">
                            {formatMoney(c.outstandingDebt)}
                          </div>
                        </div>
                      </div>
                    )}
                    {c.customerId && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setDepositTarget({
                              id: c.customerId!,
                              name: c.customerName,
                              balance: c.balance,
                              debt: c.outstandingDebt,
                            })
                          }
                        >
                          <PiggyBank size={16} /> شحن رصيد
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="تعديل الزبون"
                          onClick={() =>
                            setEditTarget({
                              id: c.customerId!,
                              name: c.customerName,
                              phone: phoneOf(c.customerId),
                              balance: c.balance,
                            })
                          }
                        >
                          <PenLine size={16} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="حذف الزبون"
                          className="text-muted-foreground hover:text-danger"
                          onClick={() =>
                            setDeleteTarget({
                              id: c.customerId!,
                              name: c.customerName,
                              salesCount: c.salesCount,
                            })
                          }
                        >
                          <Trash2 size={16} />
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* زر التفاصيل */}
                  <button
                    onClick={() => toggleExpand(c)}
                    className="w-full flex items-center justify-center gap-1 py-2 border-t border-border text-sm font-semibold text-muted-foreground hover:bg-muted transition-colors"
                  >
                    تفاصيل الفواتير
                    <ChevronDown
                      size={16}
                      className={
                        isOpen
                          ? "rotate-180 transition-transform"
                          : "transition-transform"
                      }
                    />
                  </button>

                  {/* التفاصيل (تُجلب عند التوسيع) */}
                  {isOpen && (
                    <div className="border-t border-border bg-muted/30 p-4 space-y-3 animate-fade-in">
                      {detailLoading === key || !detailSales ? (
                        <div className="text-center text-sm text-muted-foreground py-4">
                          جارٍ تحميل الفواتير…
                        </div>
                      ) : detailSales.length === 0 ? (
                        <div className="text-center text-sm text-muted-foreground py-4">
                          ما في فواتير
                        </div>
                      ) : (
                        <>
                          {/* منتجاته المختصرة */}
                          <div className="flex flex-wrap gap-1.5">
                            {productLines(detailSales).map((p, i) => (
                              <Badge key={i} tone="neutral">
                                {p.name} ×{p.quantity}
                              </Badge>
                            ))}
                          </div>
                          {/* الفواتير */}
                          {detailSales.map((s) => (
                            <div
                              key={s.id}
                              className="bg-card rounded-[var(--radius)] border border-border p-3"
                            >
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-xs text-muted-foreground">
                                  {formatDateTime(s.createdAt)}
                                </span>
                                <span className="flex items-center gap-2">
                                  {s.paymentStatus === "paid" ? (
                                    <Badge tone="success">مدفوع</Badge>
                                  ) : (
                                    <Badge tone="danger">دين</Badge>
                                  )}
                                  <span className="font-bold text-foreground">
                                    {formatMoney(s.total)}
                                  </span>
                                </span>
                              </div>
                              <div className="space-y-1">
                                {s.items.map((it, i) => (
                                  <div
                                    key={i}
                                    className="flex justify-between text-sm"
                                  >
                                    <span>
                                      {it.name}{" "}
                                      <span className="text-muted-foreground">
                                        ×{it.quantity}
                                      </span>
                                    </span>
                                    <span className="text-muted-foreground">
                                      {formatMoney(it.subtotal)}
                                    </span>
                                  </div>
                                ))}
                              </div>
                              {s.note && (
                                <div className="text-xs text-muted-foreground mt-2 pt-2 border-t border-border">
                                  📝 {s.note}
                                </div>
                              )}
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>

          <Pagination page={page} pages={pages} onChange={setPage} />
        </>
      )}

      <DepositModal
        key={`deposit-${depositTarget?.id ?? "none"}`}
        customer={depositTarget}
        currentBalance={depositTarget?.balance ?? 0}
        outstandingDebt={depositTarget?.debt ?? 0}
        onClose={() => setDepositTarget(null)}
        onDone={() => setRefreshTick((t) => t + 1)}
      />

      <CustomerEditModal
        key={`edit-${editTarget?.id ?? "none"}`}
        customer={editTarget}
        onClose={() => setEditTarget(null)}
        onDone={() => setRefreshTick((t) => t + 1)}
      />

      <AddCustomerModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onDone={() => setRefreshTick((t) => t + 1)}
      />

      {/* تأكيد حذف زبون */}
      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="حذف زبون"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-foreground">
              متأكد إنك بدك تحذف{" "}
              <span className="font-extrabold">{deleteTarget.name}</span>؟
            </p>
            {deleteTarget.salesCount > 0 && (
              <p className="text-sm text-muted-foreground bg-muted rounded-lg p-3">
                عنده {deleteTarget.salesCount} فاتورة — رح تضل بسجل المبيعات باسمه
                بس بتنفصل عنه. لو عليه دين أو عنده رصيد، لازم تسوّي الحساب أول.
              </p>
            )}
            <div className="flex gap-2">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                إلغاء
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                onClick={confirmDelete}
                disabled={deleting}
              >
                {deleting ? "جارٍ…" : "حذف"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
