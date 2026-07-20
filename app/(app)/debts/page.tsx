"use client";

import { ExportButton } from "@/components/ExportButton";
import { CustomerNameInput } from "@/components/CustomerNameInput";
import { StatCard } from "@/components/StatCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { CURRENCY } from "@/lib/config";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { isLegacyDebtSale } from "@/lib/legacy-debt";
import { PAYMENT_METHODS } from "@/lib/payment-method";
import { PaymentMethodLogo } from "@/components/PaymentMethodBadge";
import {
  getDebtSummaries,
  outstandingDebtTotal,
  type DebtSummary,
  type StatsRange,
} from "@/lib/stats";
import { owedRemainder } from "@/lib/wallet";
import { useStore } from "@/lib/store";
import type { PaymentMethod, Sale } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  CheckCircle2,
  ChevronDown,
  HandCoins,
  History,
  Phone,
  Plus,
  Search,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

const rangeLabels: Record<StatsRange, string> = {
  today: "اليوم",
  "7": "الأسبوع",
  "30": "الشهر",
  all: "الكل",
};

export default function DebtsPage() {
  const { customers, settleCustomerDebt, addLegacyDebt } = useStore();
  const toast = useToast();

  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<StatsRange>("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  // فواتير الدين فقط — مفلترة من السيرفر (فترة + بحث بالاسم)
  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ status: "debt" });
    if (range !== "all") params.set("range", range);
    if (debouncedSearch) params.set("q", debouncedSearch);
    try {
      const res = await fetch(`/api/sales?${params.toString()}`);
      if (!res.ok) throw new Error("فشل تحميل الديون");
      const data = (await res.json()) as Sale[];
      setSales(Array.isArray(data) ? data : []);
    } catch {
      setSales([]);
    } finally {
      setLoading(false);
    }
  }, [range, debouncedSearch]);

  useEffect(() => {
    void load();
  }, [load]);

  const summaries = useMemo(() => getDebtSummaries(sales), [sales]);
  const totalDebt = useMemo(() => outstandingDebtTotal(sales), [sales]);

  const exportParams = useMemo(() => {
    const p: Record<string, string> = {};
    if (range !== "all") p.range = range;
    if (debouncedSearch) p.q = debouncedSearch;
    return p;
  }, [range, debouncedSearch]);

  const [expanded, setExpanded] = useState<string | null>(null);
  const [toSettle, setToSettle] = useState<DebtSummary | null>(null);
  const [settleAmount, setSettleAmount] = useState("");
  // وسيلة الدفع المختارة عند السداد
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>("cash");

  function phoneOf(customerId: string) {
    return customers.find((c) => c.id === customerId)?.phone;
  }

  const [settling, setSettling] = useState(false);

  const [legacyOpen, setLegacyOpen] = useState(false);
  const [legacyName, setLegacyName] = useState("");
  const [legacyAmount, setLegacyAmount] = useState("");
  const [legacyNote, setLegacyNote] = useState("");
  const [legacySaving, setLegacySaving] = useState(false);

  function resetLegacyForm() {
    setLegacyName("");
    setLegacyAmount("");
    setLegacyNote("");
  }

  async function confirmLegacyDebt() {
    const name = legacyName.trim();
    const amount = +legacyAmount;
    if (!name) {
      toast("اكتب اسم الزبون", "error");
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      toast("اكتب مبلغ صحيح أكبر من صفر", "error");
      return;
    }
    setLegacySaving(true);
    try {
      await addLegacyDebt(name, +amount.toFixed(2), legacyNote.trim() || undefined);
      toast(`تم تسجيل دين قديم على ${name} — ${formatMoney(amount)}`, "success");
      setLegacyOpen(false);
      resetLegacyForm();
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : "تعذّر تسجيل الدين", "error");
    } finally {
      setLegacySaving(false);
    }
  }

  async function confirmSettle() {
    if (!toSettle) return;
    const amount = +settleAmount;
    if (!Number.isFinite(amount) || amount <= 0) {
      toast("اكتب مبلغ صحيح أكبر من صفر", "error");
      return;
    }
    if (amount > toSettle.total + 0.001) {
      toast(`المبلغ أكبر من الدين (${formatMoney(toSettle.total)})`, "error");
      return;
    }
    setSettling(true);
    try {
      const res = await settleCustomerDebt(
        toSettle.customerId,
        settleMethod,
        +amount.toFixed(2)
      );
      if (res.remainingDebt <= 0.001) {
        toast(`تم تسديد دين ${toSettle.customerName} بالكامل`, "success");
      } else {
        toast(
          `تم تسديد ${formatMoney(res.applied)} — باقي ${formatMoney(res.remainingDebt)}`,
          "success"
        );
      }
      setToSettle(null);
      setSettleAmount("");
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : "تعذّر تسديد الدين", "error");
    } finally {
      setSettling(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* شريط علوي: إضافة + تصدير */}
      <div className="flex justify-end gap-2 flex-wrap">
        <Button variant="outline" onClick={() => setLegacyOpen(true)}>
          <History size={18} /> إضافة دين قديم
        </Button>
        <ExportButton type="debts" params={exportParams} />
      </div>

      {/* ملخص */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard
          label="إجمالي الديون"
          value={formatMoney(totalDebt)}
          icon={HandCoins}
          tone="danger"
        />
        <StatCard
          label="عدد المدينين"
          value={String(summaries.length)}
          icon={Users}
          tone="primary"
        />
      </div>

      {/* فلتر الفترة + بحث (من السيرفر) */}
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
        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search
            size={18}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم المدين…"
            className="pr-11"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="p-4 flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-muted animate-pulse shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-32 bg-muted rounded animate-pulse" />
                <div className="h-3 w-44 bg-muted rounded animate-pulse" />
              </div>
              <div className="h-8 w-24 bg-muted rounded animate-pulse" />
            </Card>
          ))}
        </div>
      ) : summaries.length === 0 ? (
        <Card className="p-12 text-center">
          <div className="text-5xl mb-3">🎉</div>
          <p className="text-lg font-bold text-foreground">
            {debouncedSearch ? "ما في نتائج" : "ما في ديون!"}
          </p>
          <p className="text-muted-foreground">
            {debouncedSearch ? "جرّب اسم تاني" : "كل الحسابات مسدّدة"}
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {summaries.map((d, i) => {
            const isOpen = expanded === d.customerId;
            const phone = phoneOf(d.customerId);
            return (
              <Card key={d.customerId} className="overflow-hidden">
                {/* رأس البطاقة */}
                <div className="p-4 flex items-center gap-4 flex-wrap">
                  <span className="text-sm font-bold text-muted-foreground tabular-nums w-7 shrink-0 text-center">
                    {i + 1}
                  </span>
                  <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xl font-extrabold shrink-0">
                    {d.customerName.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-[140px]">
                    <div className="font-extrabold text-lg text-foreground">
                      {d.customerName}
                    </div>
                    <div className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                      <span>{d.salesCount} فاتورة</span>
                      <span>·</span>
                      <span>آخر دين {formatDate(d.lastDate)}</span>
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
                      المطلوب
                    </div>
                    <div className="text-xl font-extrabold text-danger">
                      {formatMoney(d.total)}
                    </div>
                  </div>
                  <Button
                    variant="success"
                    onClick={() => {
                      setSettleMethod("cash");
                      setSettleAmount(String(d.total));
                      setToSettle(d);
                    }}
                    className="shrink-0"
                  >
                    <CheckCircle2 size={18} /> تسديد
                  </Button>
                </div>

                {/* المنتجات المختصرة */}
                <div className="px-4 pb-3 flex flex-wrap gap-1.5">
                  {d.products.map((p, i) => (
                    <Badge key={i} tone="neutral">
                      {p.name} ×{p.quantity}
                    </Badge>
                  ))}
                </div>

                {/* زر التفاصيل */}
                <button
                  onClick={() =>
                    setExpanded(isOpen ? null : d.customerId)
                  }
                  className="w-full flex items-center justify-center gap-1 py-2 border-t border-border text-sm font-semibold text-muted-foreground hover:bg-muted transition-colors"
                >
                  تفاصيل الفواتير
                  <ChevronDown
                    size={16}
                    className={isOpen ? "rotate-180 transition-transform" : "transition-transform"}
                  />
                </button>

                {/* الفواتير التفصيلية */}
                {isOpen && (
                  <div className="border-t border-border bg-muted/30 p-4 space-y-3 animate-fade-in">
                    {d.sales.map((s) => (
                      <div
                        key={s.id}
                        className="bg-card rounded-[var(--radius)] border border-border p-3"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs text-muted-foreground flex items-center gap-2">
                            {formatDateTime(s.createdAt)}
                            {isLegacyDebtSale(s) && (
                              <Badge tone="warning">دين قديم</Badge>
                            )}
                          </span>
                          <span className="font-bold text-danger">
                            {formatMoney(owedRemainder(s))}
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
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* إضافة دين قديم */}
      <Modal
        open={legacyOpen}
        onClose={() => {
          setLegacyOpen(false);
          resetLegacyForm();
        }}
        title="إضافة دين قديم"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground bg-muted rounded-lg p-3">
            لتسجيل ديون قبل استخدام النظام — بتظهر كفاتورة عادية وتُسدّد بنفس
            طريقة الديون الحالية.
          </p>

          <div>
            <Label htmlFor="legacy-name">
              اسم الزبون <span className="text-danger">*</span>
            </Label>
            <CustomerNameInput
              id="legacy-name"
              value={legacyName}
              onChange={setLegacyName}
              customers={customers}
              placeholder="اسم الزبون"
            />
          </div>

          <div>
            <Label htmlFor="legacy-amount">
              المبلغ ({CURRENCY}) <span className="text-danger">*</span>
            </Label>
            <Input
              id="legacy-amount"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={legacyAmount}
              onChange={(e) => setLegacyAmount(e.target.value)}
              placeholder="0.00"
            />
          </div>

          <div>
            <Label htmlFor="legacy-note">ملاحظة (اختياري)</Label>
            <Textarea
              id="legacy-note"
              value={legacyNote}
              onChange={(e) => setLegacyNote(e.target.value)}
              placeholder="مثلاً: دين من شهر مارس"
              rows={2}
            />
          </div>

          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => {
                setLegacyOpen(false);
                resetLegacyForm();
              }}
            >
              إلغاء
            </Button>
            <Button
              className="flex-1"
              onClick={confirmLegacyDebt}
              disabled={legacySaving}
            >
              {legacySaving ? (
                "جارٍ الحفظ…"
              ) : (
                <>
                  <Plus size={18} /> تسجيل الدين
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>

      {/* تأكيد السداد */}
      <Modal
        open={!!toSettle}
        onClose={() => {
          setToSettle(null);
          setSettleAmount("");
        }}
        title="تسديد دين"
      >
        {toSettle && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 bg-muted/50 rounded-[var(--radius)] p-3">
              <div className="w-11 h-11 rounded-full bg-primary/10 text-primary flex items-center justify-center text-lg font-extrabold shrink-0">
                {toSettle.customerName.charAt(0)}
              </div>
              <div>
                <div className="font-extrabold">{toSettle.customerName}</div>
                <div className="text-sm text-muted-foreground">
                  الدين المتبقّي:{" "}
                  <span className="font-bold text-danger">
                    {formatMoney(toSettle.total)}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <Label htmlFor="settle-amount">
                المبلغ المسدّد ({CURRENCY}) <span className="text-danger">*</span>
              </Label>
              <Input
                id="settle-amount"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                max={toSettle.total}
                value={settleAmount}
                onChange={(e) => setSettleAmount(e.target.value)}
                placeholder="0.00"
              />
              <div className="flex gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => setSettleAmount(String(toSettle.total))}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  سداد كامل ({formatMoney(toSettle.total)})
                </button>
              </div>
            </div>

            {+settleAmount > 0 && +settleAmount <= toSettle.total && (
              <p className="text-sm text-muted-foreground bg-muted rounded-lg p-3">
                {+settleAmount >= toSettle.total - 0.001 ? (
                  <>رح تتسدّد كل فواتير الدين ({toSettle.salesCount}).</>
                ) : (
                  <>
                    بعد التسديد يبقى{" "}
                    <span className="font-bold text-danger">
                      {formatMoney(+(toSettle.total - +settleAmount).toFixed(2))}
                    </span>{" "}
                    — يُطبّق على الفواتير الأقدم أولاً.
                  </>
                )}
              </p>
            )}

            {/* وسيلة الدفع */}
            <div className="space-y-1.5">
              <div className="text-sm font-semibold text-foreground">
                طريقة الدفع
              </div>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_METHODS.map((m) => (
                  <button
                    key={m.value}
                    type="button"
                    onClick={() => setSettleMethod(m.value)}
                    className={cn(
                      "flex items-center justify-center gap-2 h-11 rounded-[var(--radius)] font-bold border-2 transition-all text-sm",
                      settleMethod === m.value
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:bg-muted"
                    )}
                  >
                    <PaymentMethodLogo meta={m} size={20} />
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  setToSettle(null);
                  setSettleAmount("");
                }}
              >
                إلغاء
              </Button>
              <Button
                variant="success"
                className="flex-1"
                onClick={confirmSettle}
                disabled={settling}
              >
                {settling ? "جارٍ…" : "تأكيد التسديد"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
