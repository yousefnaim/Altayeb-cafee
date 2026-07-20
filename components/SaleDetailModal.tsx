"use client";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { singlePaymentMethod } from "@/lib/cash-payments";
import { formatDateTime, formatMoney } from "@/lib/format";
import { isLegacyDebtSale } from "@/lib/legacy-debt";
import { cashPaidOf, owedRemainder, walletPaidOf } from "@/lib/wallet";
import { PAYMENT_METHODS, paymentMethodMeta } from "@/lib/payment-method";
import { PaymentMethodBadge, PaymentMethodLogo } from "@/components/PaymentMethodBadge";
import { useStore } from "@/lib/store";
import { OpenPriceModal } from "@/components/OpenPriceModal";
import type {
  CartLine,
  PaymentMethod,
  PaymentStatus,
  Product,
  Sale,
} from "@/lib/types";
import { lineSubtotal, lineUnitPrice } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Banknote, Minus, Plus, Trash2, Wallet } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

function saleToCartLines(sale: Sale, products: Product[]): CartLine[] {
  const map = new Map(products.map((p) => [p.id, p]));
  return sale.items.map((it, i) => {
    const product = map.get(it.productId);
    if (product) {
      return {
        // سطر مفتوح السعر لازم مفتاح فريد (نفس المنتج ممكن يتكرر بسعرين)
        lineId: product.isOpenPrice ? `${product.id}#${i}` : product.id,
        product,
        quantity: it.quantity,
        // نستعيد السعر المحفوظ للمنتجات مفتوحة السعر فقط؛ العادية بتاخد
        // سعرها الحالي من الكتالوج (نفس السلوك السابق)
        unitPrice: product.isOpenPrice ? it.price : undefined,
      };
    }
    // منتج انحذف من الكتالوج — نبنيه من لقطة الفاتورة
    return {
      lineId: `${it.productId}#${i}`,
      product: {
        id: it.productId,
        name: it.name,
        categoryId: "",
        price: it.price,
        isActive: true,
        createdAt: "",
        updatedAt: "",
      },
      quantity: it.quantity,
    };
  });
}

interface Props {
  sale: Sale | null;
  onClose: () => void;
  /** يُستدعى بعد تعديل أو حذف ناجح */
  onChanged?: () => void;
}

export function SaleDetailModal({ sale, onClose, onChanged }: Props) {
  const { products, customers, updateSale, deleteSale } = useStore();
  const toast = useToast();

  const [mode, setMode] = useState<"view" | "edit">("view");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [payment, setPayment] = useState<PaymentStatus>("paid");
  const [instrument, setInstrument] = useState<PaymentMethod>("cash");
  const [customerName, setCustomerName] = useState("");
  const [note, setNote] = useState("");
  const [addProductId, setAddProductId] = useState("");
  // نقّاش السعر المفتوح — lineId=null يعني سطر جديد، وإلا تعديل سطر موجود
  const [priceModal, setPriceModal] = useState<{
    product: Product;
    lineId: string | null;
  } | null>(null);

  const legacyDebt = sale ? isLegacyDebtSale(sale) : false;
  const cashPayments = sale?.cashPayments ?? [];
  const displayMethod = sale ? singlePaymentMethod(sale) : null;

  useEffect(() => {
    if (!sale) {
      setMode("view");
      setConfirmDelete(false);
      return;
    }
    setMode("view");
    setConfirmDelete(false);
    setCart(saleToCartLines(sale, products));
    setPayment(sale.paymentStatus);
    setInstrument(sale.paymentMethod ?? "cash");
    setCustomerName(sale.customerName ?? "");
    setNote(sale.note ?? "");
    setAddProductId("");
  }, [sale, products]);

  const total = useMemo(
    () => +cart.reduce((s, l) => s + lineSubtotal(l), 0).toFixed(2),
    [cart]
  );

  // في تحصيل نقدي فعلي؟ (مدفوع وباقٍ بعد الرصيد > ٠) → نختار الوسيلة
  const walletPaid = Math.min(sale?.walletPaid ?? 0, total);
  const editCashPaidNow = payment === "paid" && +(total - walletPaid).toFixed(2) > 0;

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products]
  );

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

  function addProduct() {
    if (!addProductId) return;
    const product = products.find((p) => p.id === addProductId);
    if (!product) return;
    setAddProductId("");
    // مفتوح السعر: نفتح النقّاش بدل الإضافة المباشرة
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

  async function handleSave() {
    if (!sale) return;
    if (cart.length === 0) {
      toast("لازم صنف واحد على الأقل", "error");
      return;
    }
    if (payment === "debt" && !customerName.trim()) {
      toast("لازم تكتب اسم الزبون للدين", "error");
      return;
    }
    setSaving(true);
    try {
      await updateSale(sale.id, {
        lines: cart,
        paymentStatus: payment,
        paymentMethod: editCashPaidNow ? instrument : null,
        customerName: customerName.trim() || undefined,
        note: note.trim() || undefined,
      });
      toast("تم تعديل الفاتورة", "success");
      onChanged?.();
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "تعذّر التعديل", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!sale) return;
    setDeleting(true);
    try {
      await deleteSale(sale.id);
      toast("تم حذف الفاتورة", "success");
      setConfirmDelete(false);
      onChanged?.();
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "تعذّر الحذف", "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Modal
        open={!!sale && !confirmDelete}
        onClose={onClose}
        title={mode === "edit" ? "تعديل الفاتورة" : "تفاصيل الفاتورة"}
        className={mode === "edit" ? "max-w-xl" : undefined}
      >
        {sale && mode === "view" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-extrabold text-lg">
                  {sale.customerName || "زبون عابر"}
                </div>
                <div className="text-xs text-muted-foreground">
                  {formatDateTime(sale.createdAt)}
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                {displayMethod && (
                  <PaymentMethodBadge method={displayMethod} />
                )}
                {cashPayments.length > 1 && (
                  <Badge tone="neutral">{cashPayments.length} دفعات</Badge>
                )}
                {(sale.walletPaid ?? 0) > 0 && (
                  <Badge tone="primary">من الرصيد</Badge>
                )}
                {legacyDebt && <Badge tone="warning">دين قديم</Badge>}
                {sale.paymentStatus === "paid" ? (
                  <Badge tone="success">مدفوع</Badge>
                ) : (
                  <Badge tone="danger">دين</Badge>
                )}
              </div>
            </div>

            <div className="divide-y divide-border border-y border-border">
              {sale.items.map((it, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between py-2.5"
                >
                  <span className="font-semibold">
                    {it.name}{" "}
                    <span className="text-muted-foreground text-sm">
                      × {it.quantity}
                    </span>
                  </span>
                  <span className="font-bold">{formatMoney(it.subtotal)}</span>
                </div>
              ))}
            </div>

            {sale.note && (
              <p className="text-sm text-muted-foreground bg-muted rounded-lg p-3">
                {sale.note}
              </p>
            )}

            <div className="flex items-center justify-between text-lg">
              <span className="font-semibold text-muted-foreground">
                الإجمالي
              </span>
              <span className="font-extrabold">{formatMoney(sale.total)}</span>
            </div>

            {(walletPaidOf(sale) > 0 ||
              cashPaidOf(sale) > 0 ||
              owedRemainder(sale) > 0) && (
              <div className="space-y-1 text-sm bg-muted/50 rounded-lg p-3">
                {walletPaidOf(sale) > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">مسحوب من الرصيد</span>
                    <span className="font-bold text-primary">
                      {formatMoney(walletPaidOf(sale))}
                    </span>
                  </div>
                )}
                {cashPayments.length > 0 ? (
                  <div className="space-y-2 pt-1 border-t border-border/60">
                    <div className="text-xs font-semibold text-muted-foreground">
                      الدفعات المسجّلة
                    </div>
                    {cashPayments.map((p, i) => {
                      const meta = paymentMethodMeta(p.method);
                      return (
                        <div
                          key={`${p.paidAt}-${i}`}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="flex items-center gap-1.5 text-muted-foreground min-w-0">
                            {meta && (
                              <PaymentMethodLogo meta={meta} size={16} />
                            )}
                            <span className="truncate">
                              {meta?.label ?? p.method}
                            </span>
                            <span className="text-[11px] shrink-0">
                              · {formatDateTime(p.paidAt)}
                            </span>
                          </span>
                          <span className="font-bold text-success shrink-0">
                            {formatMoney(p.amount)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  cashPaidOf(sale) > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">مسدّد نقداً</span>
                      <span className="font-bold text-success">
                        {formatMoney(cashPaidOf(sale))}
                      </span>
                    </div>
                  )
                )}
                {owedRemainder(sale) > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">الباقي (دين)</span>
                    <span className="font-bold text-danger">
                      {formatMoney(owedRemainder(sale))}
                    </span>
                  </div>
                )}
              </div>
            )}

            {sale.paymentStatus === "paid" && sale.paidAt && (
              <p className="text-xs text-muted-foreground">
                اكتمل السداد: {formatDateTime(sale.paidAt)}
              </p>
            )}

            <div className="flex gap-2 justify-end pt-1">
              {!legacyDebt && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setMode("edit")}
                >
                  تعديل
                </Button>
              )}
              <Button
                type="button"
                variant="danger"
                onClick={() => setConfirmDelete(true)}
              >
                حذف
              </Button>
            </div>
          </div>
        )}

        {sale && mode === "edit" && (
          <div className="space-y-4">
            <div className="space-y-2">
              {cart.map((l) => (
                <div
                  key={l.lineId}
                  className="flex items-center gap-2 py-2 border-b border-border"
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-bold truncate">{l.product.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatMoney(lineUnitPrice(l))}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {l.product.isOpenPrice ? (
                      // سعر مفتوح: المبلغ نفسه زر — الضغط عليه بيعدّله
                      <button
                        type="button"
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
                        <button
                          type="button"
                          onClick={() => changeQty(l.lineId, -1)}
                          className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center hover:bg-border"
                          aria-label="إنقاص"
                        >
                          <Minus size={14} />
                        </button>
                        <span className="w-8 text-center font-bold">
                          {l.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => changeQty(l.lineId, 1)}
                          className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center hover:bg-border"
                          aria-label="زيادة"
                        >
                          <Plus size={14} />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => removeLine(l.lineId)}
                      className="h-8 w-8 rounded-lg text-danger hover:bg-danger-bg flex items-center justify-center"
                      aria-label="حذف الصنف"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
              {cart.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  ما في أصناف — أضف منتجاً
                </p>
              )}
            </div>

            <div className="flex gap-2">
              <select
                value={addProductId}
                onChange={(e) => setAddProductId(e.target.value)}
                className="flex-1 h-11 rounded-[var(--radius)] border border-input bg-card px-3 text-[15px]"
              >
                <option value="">أضف منتج…</option>
                {activeProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.isOpenPrice ? "سعر مفتوح" : formatMoney(p.price)}
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                onClick={addProduct}
                disabled={!addProductId}
              >
                إضافة
              </Button>
            </div>

            <div>
              <Label>طريقة الدفع</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPayment("paid")}
                  className={cn(
                    "flex items-center justify-center gap-2 h-11 rounded-[var(--radius)] border font-semibold transition-colors",
                    payment === "paid"
                      ? "border-success bg-success/10 text-success"
                      : "border-border text-muted-foreground hover:bg-muted"
                  )}
                >
                  <Banknote size={18} />
                  مدفوع
                </button>
                <button
                  type="button"
                  onClick={() => setPayment("debt")}
                  className={cn(
                    "flex items-center justify-center gap-2 h-11 rounded-[var(--radius)] border font-semibold transition-colors",
                    payment === "debt"
                      ? "border-danger bg-danger/10 text-danger"
                      : "border-border text-muted-foreground hover:bg-muted"
                  )}
                >
                  <Wallet size={18} />
                  دين
                </button>
              </div>
            </div>

            {editCashPaidNow && (
              <div>
                <Label>وسيلة الدفع</Label>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => setInstrument(m.value)}
                      className={cn(
                        "flex items-center justify-center gap-2 h-11 rounded-[var(--radius)] border font-semibold transition-colors text-sm",
                        instrument === m.value
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border text-muted-foreground hover:bg-muted"
                      )}
                    >
                      <PaymentMethodLogo meta={m} size={18} />
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(payment === "debt" || customerName) && (
              <div>
                <Label htmlFor="sale-edit-customer">
                  اسم الزبون{payment === "debt" ? " *" : ""}
                </Label>
                <Input
                  id="sale-edit-customer"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  list="sale-edit-customers"
                  placeholder="اسم الزبون"
                />
                <datalist id="sale-edit-customers">
                  {customers.map((c) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
              </div>
            )}

            <div>
              <Label htmlFor="sale-edit-note">ملاحظة</Label>
              <Textarea
                id="sale-edit-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="اختياري"
              />
            </div>

            <div className="flex items-center justify-between text-lg border-t border-border pt-3">
              <span className="font-semibold text-muted-foreground">
                الإجمالي
              </span>
              <span className="font-extrabold">{formatMoney(total)}</span>
            </div>

            <div className="flex gap-2 justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setMode("view")}
                disabled={saving}
              >
                إلغاء
              </Button>
              <Button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving || cart.length === 0}
              >
                {saving ? "جارٍ الحفظ…" : "حفظ التعديل"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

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

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="حذف الفاتورة؟"
      >
        <p className="text-muted-foreground mb-4">
          هل تريد حذف فاتورة{" "}
          <span className="font-bold text-foreground">
            {sale?.customerName || "زبون عابر"}
          </span>{" "}
          بقيمة {sale ? formatMoney(sale.total) : ""}؟ سيتم تحديث الإحصائيات
          والديون والمخزن تلقائياً.
        </p>
        <div className="flex gap-2 justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmDelete(false)}
            disabled={deleting}
          >
            إلغاء
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={() => void handleDelete()}
            disabled={deleting}
          >
            {deleting ? "جارٍ الحذف…" : "حذف"}
          </Button>
        </div>
      </Modal>
    </>
  );
}
