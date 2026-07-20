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
  // سعر مفتوح: البائع بيحدد المبلغ وقت البيع (price بيصير سعر مقترح)
  isOpenPrice: z.boolean().default(false),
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

// البيع: العميل يرسل المنتجات والكميات — السيرفر يحسب الأسعار من الداتا بيز.
// الاستثناءات: (١) المنتجات مفتوحة السعر بيتقبّل فيها price المُرسل، (٢) الفواتير
// المرفوعة من الأوفلاين بيتقبّل فيها unitPrice لأي منتج (لأن الزبون فعلاً دفع
// المبلغ اللي شافه الكاشير وقتها، حتى لو انتغيّر سعر الكتالوج بعدها).
export const saleInput = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().min(1),
        price: z.number().nonnegative().optional(),
        // سعر الوحدة وقت البيع الفعلي — يُستخدم فقط لو offline=true
        unitPrice: z.number().nonnegative().optional(),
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
  // UUID مُولّد من العميل — يخلي إعادة الإرسال آمنة (upsert onConflict:id)
  id: z.string().uuid().optional(),
  // وقت البيعة الفعلي على الجهاز (ISO) — السيرفر بيحد النطاق
  createdAt: z.string().datetime().optional(),
  // علم إن الفاتورة رُفعت من طابور الأوفلاين
  offline: z.boolean().optional(),
});

// تسديد ديون زبون (كامل أو جزئي) — FIFO على الفواتير الأقدم
export const settleInput = z.object({
  paymentMethod: z.enum(["cash", "palpay", "jawwal", "bop"]),
  amount: z.coerce
    .number({ message: "المبلغ مطلوب" })
    .positive("المبلغ لازم يكون أكبر من صفر"),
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

// دين قديم — يُسجّل كفاتورة اصطناعية في sales
export const legacyDebtInput = z.object({
  customerName: z.string().trim().min(1, "اسم الزبون مطلوب"),
  amount: z.number().positive("المبلغ لازم يكون أكبر من صفر"),
  note: z.string().trim().optional(),
});

export type SaleInput = z.infer<typeof saleInput>;
export type LegacyDebtInput = z.infer<typeof legacyDebtInput>;
export type DepositInput = z.infer<typeof depositInput>;
export type ProductInput = z.infer<typeof productInput>;
export type MaterialInput = z.infer<typeof materialInput>;
export type CategoryInput = z.infer<typeof categoryInput>;
export type CustomerInput = z.infer<typeof customerInput>;
export type PurchaseInput = z.infer<typeof purchaseInput>;
