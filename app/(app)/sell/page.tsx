"use client";

import { CustomerNameInput } from "@/components/CustomerNameInput";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/Toast";
import { CURRENCY } from "@/lib/config";
import { customerNameKey } from "@/lib/customer-name";
import { formatMoney } from "@/lib/format";
import { PAYMENT_METHODS } from "@/lib/payment-method";
import { PaymentMethodLogo } from "@/components/PaymentMethodBadge";
import { useStore } from "@/lib/store";
import { OpenPriceModal } from "@/components/OpenPriceModal";
import type { CartLine, PaymentMethod, PaymentStatus, Product } from "@/lib/types";
import { lineSubtotal, lineUnitPrice } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  Banknote,
  Minus,
  PiggyBank,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Wallet,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

// طريقة الدفع: كاش / دين / من الرصيد المدفوع مسبقاً
type PayMethod = "paid" | "debt" | "wallet";

export default function SellPage() {
  const { categories, customers, balances, addSale } = useStore();
  const toast = useToast();

  const [activeCat, setActiveCat] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filtered, setFiltered] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [cart, setCart] = useState<CartLine[]>([]);
  // نقّاش السعر المفتوح — lineId=null يعني سطر جديد، وإلا تعديل سطر موجود
  const [priceModal, setPriceModal] = useState<{
    product: Product;
    lineId: string | null;
  } | null>(null);
  const [payment, setPayment] = useState<PayMethod>("paid");
  // حالة الباقي لما الرصيد ما يغطّي كل السلة (كاش أو دين)
  const [walletRemainder, setWalletRemainder] = useState<PaymentStatus>("paid");
  // وسيلة الدفع النقدي (كاش / بال باي / جوال باي / بنك فلسطين)
  const [instrument, setInstrument] = useState<PaymentMethod>("cash");
  const [customerName, setCustomerName] = useState("");
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ isActive: "true" });
    if (activeCat !== "all") params.set("categoryId", activeCat);
    if (debouncedSearch) params.set("q", debouncedSearch);

    setProductsLoading(true);
    fetch(`/api/products?${params}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("فشل تحميل المنتجات");
        return res.json() as Promise<Product[]>;
      })
      .then((data) => {
        if (!cancelled) setFiltered(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!cancelled) setFiltered([]);
      })
      .finally(() => {
        if (!cancelled) setProductsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeCat, debouncedSearch]);

  const total = useMemo(
    () => +cart.reduce((s, l) => s + lineSubtotal(l), 0).toFixed(2),
    [cart]
  );
  const itemsCount = cart.reduce((s, l) => s + l.quantity, 0);

  // الزبون المطابق للاسم المكتوب — لجلب رصيده المدفوع مسبقاً
  const selectedCustomer = useMemo(() => {
    const key = customerNameKey(customerName);
    if (!key) return null;
    return customers.find((c) => customerNameKey(c.name) === key) ?? null;
  }, [customerName, customers]);
  const balance = selectedCustomer ? balances[selectedCustomer.id] ?? 0 : 0;
  const canUseWallet = balance > 0;
  // لو اختار «من الرصيد» ثم صار الزبون بدون رصيد، بنعامله كأنه كاش تلقائياً
  const method: PayMethod =
    payment === "wallet" && !canUseWallet ? "paid" : payment;
  const walletPart =
    method === "wallet" ? +Math.min(balance, total).toFixed(2) : 0;
  const remainder = +(total - walletPart).toFixed(2);
  // في تحصيل نقدي فعلي الآن؟ (بيع مدفوع، أو باقي رصيد مدفوع كاش) → نختار الوسيلة
  const cashPaidNow =
    method === "paid" ||
    (method === "wallet" && remainder > 0 && walletRemainder === "paid");

  function addToCart(product: Product) {
    // مفتوح السعر: نفتح النقّاش والبائع بيحدد المبلغ
    if (product.isOpenPrice) {
      setPriceModal({ product, lineId: null });
      return;
    }
    setCart((prev) => {
      const found = prev.find((l) => l.lineId === product.id);
      if (found) {
        return prev.map((l) =>
          l.lineId === product.id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [...prev, { lineId: product.id, product, quantity: 1 }];
    });
  }

  /** تأكيد سعر مفتوح — سطر جديد، أو تعديل سطر موجود */
  function applyOpenPrice(amount: number) {
    const target = priceModal;
    if (!target) return;
    setCart((prev) => {
      if (target.lineId) {
        return prev.map((l) =>
          l.lineId === target.lineId ? { ...l, unitPrice: amount } : l
        );
      }
      // كل بيعة سعر مفتوح سطر مستقل — ما بتندمج مع سطر سابق لنفس المنتج
      return [
        ...prev,
        {
          lineId: crypto.randomUUID(),
          product: target.product,
          quantity: 1,
          unitPrice: amount,
        },
      ];
    });
  }

  function changeQty(lineId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) =>
          l.lineId === lineId ? { ...l, quantity: l.quantity + delta } : l
        )
        .filter((l) => l.quantity > 0)
    );
  }

  function removeLine(lineId: string) {
    setCart((prev) => prev.filter((l) => l.lineId !== lineId));
  }

  /** مجموع كميات المنتج عبر كل أسطره (ممكن يكون له أكتر من سطر بسعر مفتوح) */
  function qtyInCart(productId: string) {
    return cart.reduce(
      (s, l) => (l.product.id === productId ? s + l.quantity : s),
      0
    );
  }

  function reset() {
    setCart([]);
    setCustomerName("");
    setNote("");
    setShowNote(false);
    setPayment("paid");
    setWalletRemainder("paid");
    setInstrument("cash");
  }

  const [saving, setSaving] = useState(false);

  async function confirmSale() {
    if (cart.length === 0) return;
    if ((method === "debt" || method === "wallet") && !customerName.trim()) {
      toast(
        method === "wallet"
          ? "لازم تختار الزبون صاحب الرصيد"
          : "لازم تكتب اسم الزبون للدين",
        "error"
      );
      return;
    }
    const label = customerName.trim();
    const useWallet = method === "wallet";
    // حالة الباقي المُرسلة للسيرفر
    let apiStatus: PaymentStatus;
    if (method === "wallet") apiStatus = remainder > 0 ? walletRemainder : "paid";
    else apiStatus = method;

    setSaving(true);
    try {
      await addSale({
        lines: cart,
        paymentStatus: apiStatus,
        // الوسيلة تُرسل فقط لما في تحصيل نقدي الآن (السيرفر بيحسمها نهائياً)
        paymentMethod: cashPaidNow ? instrument : null,
        useWallet,
        customerName: label || undefined,
        note: note.trim() || undefined,
      });

      let msg: string;
      if (useWallet) {
        if (remainder <= 0) {
          msg = `تم الدفع من رصيد ${label} — ${formatMoney(total)}`;
        } else if (apiStatus === "debt") {
          msg = `انسحب ${formatMoney(walletPart)} من رصيد ${label} + دين ${formatMoney(remainder)}`;
        } else {
          msg = `انسحب ${formatMoney(walletPart)} من رصيد ${label} + كاش ${formatMoney(remainder)}`;
        }
      } else if (method === "debt") {
        msg = `تم تسجيل دين على ${label} بقيمة ${formatMoney(total)}`;
      } else {
        msg = `تم البيع بنجاح — ${formatMoney(total)}`;
      }
      toast(msg, "success");
      reset();
    } catch (e) {
      toast(e instanceof Error ? e.message : "تعذّر حفظ البيع", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-6">
      {/* ===== المنتجات ===== */}
      <div>
        {/* بحث */}
        <div className="relative mb-4">
          <Search
            size={18}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن منتج…"
            className="pr-11"
          />
        </div>

        {/* فئات */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
          <CatChip
            active={activeCat === "all"}
            onClick={() => setActiveCat("all")}
            label="الكل"
          />
          {categories.map((c) => (
            <CatChip
              key={c.id}
              active={activeCat === c.id}
              onClick={() => setActiveCat(c.id)}
              label={c.name}
            />
          ))}
        </div>

        {/* شبكة المنتجات */}
        {productsLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="bg-card border border-border rounded-[var(--radius)] p-3 space-y-2"
              >
                <Skeleton className="h-10 w-10 mx-auto rounded-lg" />
                <Skeleton className="h-4 w-3/4 mx-auto" />
                <Skeleton className="h-4 w-1/2 mx-auto" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center text-muted-foreground py-16">
            ما في منتجات مطابقة
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {filtered.map((p) => {
              const q = qtyInCart(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => addToCart(p)}
                  className={cn(
                    "relative bg-card border rounded-[var(--radius)] p-3 text-center transition-all hover:-translate-y-0.5 hover:shadow-md active:scale-95",
                    q > 0 ? "border-primary ring-1 ring-primary" : "border-border"
                  )}
                >
                  {q > 0 && (
                    <span className="absolute top-2 left-2 bg-primary text-primary-foreground text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center">
                      {q}
                    </span>
                  )}
                  <div className="font-bold text-sm text-foreground leading-tight min-h-[2.5em] flex items-center justify-center">
                    {p.name}
                  </div>
                  {p.isOpenPrice ? (
                    <div className="text-primary font-extrabold mt-1 text-sm">
                      سعر مفتوح
                    </div>
                  ) : (
                    <div className="text-primary font-extrabold mt-1">
                      {p.price.toFixed(2)}{" "}
                      <span className="text-xs font-semibold">{CURRENCY}</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ===== السلة ===== */}
      <div className="xl:sticky xl:top-24 xl:self-start">
        <div className="bg-card border border-border rounded-[calc(var(--radius)+4px)] shadow-sm flex flex-col max-h-[calc(100vh-8rem)]">
          <div className="flex items-center justify-between p-4 border-b border-border">
            <div className="flex items-center gap-2 font-bold text-foreground">
              <ShoppingCart size={20} className="text-primary" />
              السلة
              {itemsCount > 0 && (
                <Badge tone="primary">{itemsCount} قطعة</Badge>
              )}
            </div>
            {cart.length > 0 && (
              <button
                onClick={reset}
                className="text-muted-foreground hover:text-danger text-sm font-semibold"
              >
                تفريغ
              </button>
            )}
          </div>

          {/* عناصر السلة */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-[120px]">
            {cart.length === 0 ? (
              <div className="text-center text-muted-foreground py-10 text-sm">
                اضغط على منتج لإضافته للسلة
              </div>
            ) : (
              cart.map((l) => (
                <div
                  key={l.lineId}
                  className="flex items-center gap-2 bg-muted/50 rounded-[var(--radius)] p-2 animate-pop-in"
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-sm truncate">
                      {l.product.name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatMoney(lineUnitPrice(l))}
                    </div>
                  </div>
                  {l.product.isOpenPrice ? (
                    // سعر مفتوح: المبلغ نفسه زر — الضغط عليه بيعدّله
                    <button
                      onClick={() =>
                        setPriceModal({ product: l.product, lineId: l.lineId })
                      }
                      className="px-3 h-8 rounded-lg border-2 border-primary/40 text-primary font-extrabold text-sm hover:bg-primary/10 transition-colors tabular-nums"
                      aria-label="تعديل السعر"
                    >
                      {lineUnitPrice(l).toFixed(2)}
                    </button>
                  ) : (
                    <>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => changeQty(l.lineId, -1)}
                          className="w-7 h-7 rounded-lg bg-card border border-border flex items-center justify-center hover:bg-muted"
                          aria-label="إنقاص"
                        >
                          <Minus size={14} />
                        </button>
                        <span className="w-7 text-center font-bold">
                          {l.quantity}
                        </span>
                        <button
                          onClick={() => changeQty(l.lineId, 1)}
                          className="w-7 h-7 rounded-lg bg-card border border-border flex items-center justify-center hover:bg-muted"
                          aria-label="زيادة"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      <div className="w-16 text-left font-bold text-sm">
                        {lineSubtotal(l).toFixed(2)}
                      </div>
                    </>
                  )}
                  <button
                    onClick={() => removeLine(l.lineId)}
                    className="text-muted-foreground hover:text-danger p-1"
                    aria-label="حذف"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* الدفع + التأكيد */}
          <div className="border-t border-border p-4 space-y-3">
            <div>
              <Label htmlFor="cust">
                اسم الزبون{" "}
                {method === "debt" || method === "wallet" ? (
                  <span className="text-danger">*</span>
                ) : (
                  <span className="text-muted-foreground font-normal">
                    (اختياري)
                  </span>
                )}
              </Label>
              <CustomerNameInput
                id="cust"
                value={customerName}
                onChange={setCustomerName}
                customers={customers}
                placeholder="اسم الزبون"
              />
            </div>

            {/* رصيد الزبون المدفوع مسبقاً */}
            {canUseWallet && (
              <div className="flex items-center justify-between bg-success-bg text-success rounded-[var(--radius)] px-3 py-2">
                <span className="flex items-center gap-1.5 text-sm font-semibold">
                  <PiggyBank size={16} /> رصيد {selectedCustomer?.name}
                </span>
                <span className="font-extrabold">{formatMoney(balance)}</span>
              </div>
            )}

            <div className={cn("grid gap-2", canUseWallet ? "grid-cols-3" : "grid-cols-2")}>
              <button
                onClick={() => setPayment("paid")}
                className={cn(
                  "flex items-center justify-center gap-2 h-11 rounded-[var(--radius)] font-bold border-2 transition-all",
                  method === "paid"
                    ? "border-success bg-success-bg text-success"
                    : "border-border text-muted-foreground hover:bg-muted"
                )}
              >
                <Banknote size={18} /> مدفوع
              </button>
              <button
                onClick={() => setPayment("debt")}
                className={cn(
                  "flex items-center justify-center gap-2 h-11 rounded-[var(--radius)] font-bold border-2 transition-all",
                  method === "debt"
                    ? "border-danger bg-danger-bg text-danger"
                    : "border-border text-muted-foreground hover:bg-muted"
                )}
              >
                <Wallet size={18} /> دين
              </button>
              {canUseWallet && (
                <button
                  onClick={() => setPayment("wallet")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 h-11 rounded-[var(--radius)] font-bold border-2 transition-all text-sm",
                    method === "wallet"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground hover:bg-muted"
                  )}
                >
                  <PiggyBank size={18} /> من الرصيد
                </button>
              )}
            </div>

            {/* تفصيل السحب من الرصيد */}
            {method === "wallet" && cart.length > 0 && (
              remainder > 0 ? (
                <div className="bg-muted/60 rounded-[var(--radius)] p-3 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">من الرصيد</span>
                    <span className="font-bold text-primary">
                      {formatMoney(walletPart)}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">الباقي المطلوب</span>
                    <span className="font-bold text-foreground">
                      {formatMoney(remainder)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      onClick={() => setWalletRemainder("paid")}
                      className={cn(
                        "h-9 rounded-lg text-sm font-bold border-2 transition-all",
                        walletRemainder === "paid"
                          ? "border-success bg-success-bg text-success"
                          : "border-border text-muted-foreground hover:bg-muted"
                      )}
                    >
                      الباقي كاش
                    </button>
                    <button
                      onClick={() => setWalletRemainder("debt")}
                      className={cn(
                        "h-9 rounded-lg text-sm font-bold border-2 transition-all",
                        walletRemainder === "debt"
                          ? "border-danger bg-danger-bg text-danger"
                          : "border-border text-muted-foreground hover:bg-muted"
                      )}
                    >
                      الباقي دين
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-sm font-semibold text-success bg-success-bg rounded-[var(--radius)] px-3 py-2 text-center">
                  بينزل كامل المبلغ ({formatMoney(total)}) من الرصيد
                </div>
              )
            )}

            {/* وسيلة الدفع النقدي — تظهر فقط لما في تحصيل نقدي الآن */}
            {cashPaidNow && (
              <div className="space-y-1.5">
                <Label>طريقة الدفع</Label>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => setInstrument(m.value)}
                      className={cn(
                        "flex items-center justify-center gap-2 h-11 rounded-[var(--radius)] font-bold border-2 transition-all text-sm",
                        instrument === m.value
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
            )}

            {showNote ? (
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="ملاحظة (اختياري)"
                rows={2}
              />
            ) : (
              <button
                onClick={() => setShowNote(true)}
                className="text-sm text-primary font-semibold hover:underline"
              >
                + إضافة ملاحظة
              </button>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className="text-muted-foreground font-semibold">
                الإجمالي
              </span>
              <span className="text-2xl font-extrabold text-foreground">
                {formatMoney(total)}
              </span>
            </div>

            <Button
              onClick={confirmSale}
              size="lg"
              className="w-full"
              disabled={cart.length === 0 || saving}
            >
              {saving ? "جارٍ الحفظ…" : "تأكيد البيع"}
            </Button>
          </div>
        </div>
      </div>

      {/* نقّاش السعر المفتوح (بهارات/مكسرات) */}
      <OpenPriceModal
        open={priceModal !== null}
        product={priceModal?.product ?? null}
        initialAmount={
          priceModal?.lineId
            ? cart.find((l) => l.lineId === priceModal.lineId)?.unitPrice
            : undefined
        }
        onClose={() => setPriceModal(null)}
        onConfirm={applyOpenPrice}
      />
    </div>
  );
}

function CatChip({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-1.5 h-10 px-4 rounded-full font-semibold whitespace-nowrap transition-all border",
        active
          ? "bg-primary text-primary-foreground border-primary shadow-sm"
          : "bg-card text-foreground border-border hover:bg-muted"
      )}
    >
      {label}
    </button>
  );
}
