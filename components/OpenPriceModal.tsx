"use client";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CURRENCY } from "@/lib/config";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Delete } from "lucide-react";
import { useEffect, useState } from "react";

/** مبالغ شائعة — ضغطة وحدة بتأكّد السطر فوراً (أسرع طريق على الكاش) */
const QUICK_AMOUNTS = [1, 2, 3, 5, 10];

interface Props {
  open: boolean;
  product: Product | null;
  /** المبلغ الحالي لما نكون بنعدّل سطر موجود */
  initialAmount?: number;
  onClose: () => void;
  onConfirm: (amount: number) => void;
}

/**
 * نقّاش إدخال سعر للمنتجات مفتوحة السعر (بهارات/مكسرات/جلي).
 * نفس المكوّن بيستخدم للإضافة وللتعديل — الفرق بس initialAmount.
 */
export function OpenPriceModal({
  open,
  product,
  initialAmount,
  onClose,
  onConfirm,
}: Props) {
  // المبلغ كنص عشان يضبط إدخال «2.» و«0.5» أثناء الكتابة
  const [raw, setRaw] = useState("");

  useEffect(() => {
    if (!open) return;
    setRaw(initialAmount != null && initialAmount > 0 ? String(initialAmount) : "");
  }, [open, initialAmount, product?.id]);

  const amount = +(parseFloat(raw) || 0).toFixed(2);
  const isEditing = initialAmount != null && initialAmount > 0;

  function press(key: string) {
    setRaw((prev) => {
      if (key === ".") return prev.includes(".") ? prev : (prev || "0") + ".";
      // منع أكتر من خانتين بعد الفاصلة
      const [, decimals] = prev.split(".");
      if (decimals != null && decimals.length >= 2) return prev;
      if (prev === "0") return key;
      return prev + key;
    });
  }

  function confirm(value: number) {
    if (value <= 0) return;
    onConfirm(+value.toFixed(2));
    onClose();
  }

  if (!product) return null;

  return (
    <Modal open={open} onClose={onClose} title={product.name} className="max-w-sm">
      <div className="space-y-4">
        {/* المبلغ الحالي */}
        <div className="bg-muted/60 rounded-[var(--radius)] py-5 text-center">
          <div className="text-4xl font-extrabold text-foreground tabular-nums">
            {raw || "0"}
            <span className="text-lg font-bold text-muted-foreground mr-2">
              {CURRENCY}
            </span>
          </div>
        </div>

        {/* مبالغ سريعة — ضغطة وحدة بتضيف السطر مباشرة */}
        <div>
          <div className="text-xs font-semibold text-muted-foreground mb-1.5">
            مبالغ سريعة
          </div>
          <div className="grid grid-cols-5 gap-2">
            {QUICK_AMOUNTS.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => confirm(a)}
                className="h-12 rounded-[var(--radius)] border-2 border-border font-extrabold text-foreground hover:border-primary hover:bg-primary/10 active:scale-95 transition-all tabular-nums"
              >
                {a}
              </button>
            ))}
          </div>
        </div>

        {/* لوحة أرقام للمبالغ غير الشائعة */}
        <div className="grid grid-cols-3 gap-2">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0"].map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => press(k)}
              className="h-14 rounded-[var(--radius)] bg-muted/60 font-extrabold text-xl text-foreground hover:bg-muted active:scale-95 transition-all tabular-nums"
            >
              {k}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setRaw((p) => p.slice(0, -1))}
            className="h-14 rounded-[var(--radius)] bg-muted/60 flex items-center justify-center text-muted-foreground hover:bg-muted hover:text-danger active:scale-95 transition-all"
            aria-label="مسح رقم"
          >
            <Delete size={22} />
          </button>
        </div>

        <Button
          onClick={() => confirm(amount)}
          size="lg"
          className={cn("w-full", amount <= 0 && "opacity-50")}
          disabled={amount <= 0}
        >
          {isEditing ? "تعديل السعر" : "إضافة للسلة"}
        </Button>
      </div>
    </Modal>
  );
}
