/** الأنواع — نفس شكل الـ MongoDB models (مرحلة الباك تستخدم نفسها) */

export interface Category {
  id: string;
  name: string;
  color: string; // لون خلفية خفيف للفئة
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  categoryId: string;
  price: number; // سعر البيع (سعر مقترح لو السعر مفتوح)
  cost?: number; // سعر التكلفة (اختياري لحساب الربح)
  isActive: boolean;
  isOpenPrice?: boolean; // البائع بيكتب المبلغ وقت البيع (بهارات/مكسرات)
  createdAt: string;
  updatedAt: string;
}

/** مادة خام للمخزن — مش للبيع */
export interface Material {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  createdAt: string;
}

export type PaymentStatus = "paid" | "debt";

/** وسيلة الدفع النقدي — مستقلة عن حالة الدفع (paid/debt) */
export type PaymentMethod = "cash" | "palpay" | "jawwal" | "bop";

/** دفعة نقدية مسجّلة على فاتورة (تسديد جزئي أو كامل) */
export interface CashPayment {
  amount: number;
  method: PaymentMethod;
  paidAt: string;
}

/** بند داخل الفاتورة — نسخة من بيانات المنتج وقت البيع (snapshot) */
export interface SaleItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  subtotal: number;
  /** سعر الكتالوج وقت الرفع — يُملأ فقط لو سعر البيع الأوفلاين خالف الكتالوج */
  catalogPriceAtSync?: number;
}

export interface Sale {
  id: string;
  items: SaleItem[];
  total: number;
  walletPaid?: number; // الجزء المغطّى من رصيد الزبون (٠ للبيوع العادية)
  cashPaid?: number; // جزء مسدّد نقداً (كاش/بال باي/…) على فاتورة دين
  cashPayments?: CashPayment[]; // سجل كل دفعة نقدية (مبلغ + وسيلة + وقت)
  paymentStatus: PaymentStatus; // حالة الباقي (total − walletPaid − cashPaid)
  paymentMethod?: PaymentMethod | null; // وسيلة الدفع للبيع المدفوع دفعة واحدة (قديم)
  customerId?: string;
  customerName?: string;
  note?: string;
  createdAt: string;
  paidAt?: string; // يُملأ لما الدين يتسدّد
  /** وقت الاستقبال على السيرفر — يُملأ للفواتير المرفوعة من الأوفلاين */
  syncedAt?: string | null;
}

/** شحنة رصيد لزبون — مصاري مدفوعة مقدّماً (أمانة) */
export interface Deposit {
  id: string;
  customerId: string;
  amount: number;
  note?: string;
  createdAt: string;
}

/** صفوف السلة أثناء البيع (قبل الحفظ) */
export interface CartLine {
  /** مفتاح السطر — = product.id للسعر الثابت، معرّف فريد لكل سطر سعر مفتوح
   *  (لأن نفس المنتج ممكن ينباع بسعرين مختلفين بنفس الفاتورة) */
  lineId: string;
  product: Product;
  quantity: number;
  /** السعر المُدخل يدوياً — للمنتجات مفتوحة السعر فقط */
  unitPrice?: number;
}

/** سعر الوحدة الفعلي لسطر سلة (المُدخل يدوياً أو سعر الكتالوج) */
export function lineUnitPrice(line: CartLine): number {
  return line.unitPrice ?? line.product.price;
}

/** مجموع سطر سلة */
export function lineSubtotal(line: CartLine): number {
  return +(lineUnitPrice(line) * line.quantity).toFixed(2);
}

/** تسجيل وارد (منتج للبيع أو مادة خام) */
export type PurchaseKind = "product" | "material";

/** وحدة عدّ الوارد — قطعة / صندوق / كرتونة */
export type PurchaseUnit = "piece" | "box" | "carton";

export interface Purchase {
  id: string;
  kind: PurchaseKind;
  productId?: string;
  materialId?: string;
  itemName: string;
  quantity: number;
  unit: PurchaseUnit; // وحدة العدّ (piece للتسجيلات القديمة)
  unitCost?: number;
  totalCost?: number;
  note?: string;
  createdAt: string;
}
