import { z } from "zod";

export const categoryInput = z.object({
  name: z.string().trim().min(1, "الاسم مطلوب"),
  color: z.string().trim().default("#eee"),
});

export const productInput = z.object({
  name: z.string().trim().min(1, "الاسم مطلوب"),
  categoryId: z.string().min(1, "الفئة مطلوبة"),
  price: z.number().nonnegative("السعر لازم يكون موجب"),
  cost: z.number().nonnegative().optional(),
  isActive: z.boolean().default(true),
});

export const productUpdate = productInput.partial();

export const materialInput = z.object({
  name: z.string().trim().min(1, "الاسم مطلوب"),
  isActive: z.boolean().default(true),
});

export const materialUpdate = materialInput.partial();

export const customerInput = z.object({
  name: z.string().trim().min(1, "الاسم مطلوب"),
  phone: z.string().trim().optional(),
});

// البيع: العميل يرسل المنتجات والكميات فقط — السيرفر يحسب الأسعار من الداتا بيز
export const saleInput = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1),
      })
    )
    .min(1, "لازم صنف واحد على الأقل"),
  // حالة الباقي بعد السحب من الرصيد (paid = مدفوع، debt = دين)
  paymentStatus: z.enum(["paid", "debt"]),
  // وسيلة الدفع النقدي — السيرفر يحسمها نهائياً (null للدين أو الرصيد الكامل)
  paymentMethod: z.enum(["cash", "palpay", "jawwal", "bop"]).nullish(),
  // اسحب من رصيد الزبون المدفوع مسبقاً؛ السيرفر بيحسب المبلغ الفعلي
  useWallet: z.boolean().default(false),
  customerName: z.string().trim().optional(),
  note: z.string().trim().optional(),
});

// تسديد كامل ديون زبون — لازم نعرف وسيلة الدفع (كاش/بال باي/جوال باي/بنك فلسطين)
export const settleInput = z.object({
  paymentMethod: z.enum(["cash", "palpay", "jawwal", "bop"]),
});

// شحن رصيد لزبون — بيسدّد الدين المتبقّي تلقائياً والباقي بيصير رصيد
export const depositInput = z.object({
  amount: z.number().positive("المبلغ لازم يكون أكبر من صفر"),
  note: z.string().trim().optional(),
});

// تعديل رصيد زبون لقيمة محددة (تصحيح يدوي)
export const balanceSetInput = z.object({
  balance: z.number().nonnegative("الرصيد لازم يكون صفر أو أكثر"),
});

const purchaseUnitEnum = z.enum(["piece", "box", "carton"]).default("piece");

export const purchaseInput = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("product"),
    productId: z.string().min(1, "المنتج مطلوب"),
    quantity: z.number().int().min(1, "الكمية لازم تكون ١ على الأقل"),
    unit: purchaseUnitEnum,
    unitCost: z.number().nonnegative("التكلفة لازم تكون موجبة").optional(),
    note: z.string().trim().optional(),
  }),
  z.object({
    kind: z.literal("material"),
    materialId: z.string().min(1, "المادة مطلوبة"),
    quantity: z.number().int().min(1, "الكمية لازم تكون ١ على الأقل"),
    unit: purchaseUnitEnum,
    unitCost: z.number().nonnegative("التكلفة لازم تكون موجبة").optional(),
    note: z.string().trim().optional(),
  }),
]);

// تعديل تسجيلة وارد — الصنف/النوع يظل كما هو، نعدّل الكمية/الوحدة/التكلفة/الملاحظة
export const purchaseUpdate = z.object({
  quantity: z.number().int().min(1, "الكمية لازم تكون ١ على الأقل"),
  unit: purchaseUnitEnum,
  unitCost: z.number().nonnegative("التكلفة لازم تكون موجبة").optional(),
  note: z.string().trim().optional(),
});

export type SaleInput = z.infer<typeof saleInput>;
export type DepositInput = z.infer<typeof depositInput>;
export type ProductInput = z.infer<typeof productInput>;
export type MaterialInput = z.infer<typeof materialInput>;
export type CategoryInput = z.infer<typeof categoryInput>;
export type CustomerInput = z.infer<typeof customerInput>;
export type PurchaseInput = z.infer<typeof purchaseInput>;
