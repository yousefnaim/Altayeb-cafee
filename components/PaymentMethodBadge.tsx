"use client";

import { paymentMethodMeta, type PaymentMethodMeta } from "@/lib/payment-method";
import { cn } from "@/lib/utils";
import { Banknote } from "lucide-react";
import { useState } from "react";

/**
 * شعار طريقة الدفع: صورة من public، ويرجع لأيقونة الكاش لو ما في شعار
 * أو لو فشل تحميل الصورة (fallback رشيق قبل ما يحفظ المستخدم الصور).
 */
export function PaymentMethodLogo({
  meta,
  size = 20,
  fill = false,
  className,
}: {
  meta: PaymentMethodMeta;
  size?: number;
  /** يملأ الحاوية (للبطاقات الكبيرة في الإحصائيات) */
  fill?: boolean;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);

  if (!meta.logo || broken) {
    return (
      <Banknote
        size={fill ? undefined : size}
        className={cn(fill && "w-full h-full", className)}
        style={{ color: meta.color }}
        aria-hidden
      />
    );
  }

  if (fill) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- صور محلية بسيطة، بلا next/image
      <img
        src={meta.logo}
        alt={meta.label}
        onError={() => setBroken(true)}
        className={cn("w-full h-full object-contain", className)}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- صور محلية بسيطة، بلا next/image
    <img
      src={meta.logo}
      alt={meta.label}
      width={size}
      height={size}
      onError={() => setBroken(true)}
      className={cn("object-cover rounded-md shrink-0", className)}
      style={{ width: size, height: size }}
    />
  );
}

/** شارة صغيرة: شعار + تسمية طريقة الدفع. تُرجع null لو غير معروفة */
export function PaymentMethodBadge({
  method,
  className,
}: {
  method?: string | null;
  className?: string;
}) {
  const meta = paymentMethodMeta(method);
  if (!meta) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold",
        className
      )}
      style={{ background: `${meta.color}1a`, color: meta.color }}
    >
      <PaymentMethodLogo meta={meta} size={16} />
      {meta.label}
    </span>
  );
}
