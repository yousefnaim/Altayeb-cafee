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
  price: number; // سعر البيع
  cost?: number; // سعر التكلفة (اختياري لحساب الربح)
  isActive: boolean;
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

/** بند داخل الفاتورة — نسخة من بيانات المنتج وقت البيع (snapshot) */
export interface SaleItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  subtotal: number;
}

export interface Sale {
  id: string;
  items: SaleItem[];
  total: number;
  walletPaid?: number; // الجزء المغطّى من رصيد الزبون (٠ للبيوع العادية)
  paymentStatus: PaymentStatus; // حالة الباقي (total − walletPaid)
  paymentMethod?: PaymentMethod | null; // وسيلة الدفع النقدي (null للدين أو الرصيد الكامل)
  customerId?: string;
  customerName?: string;
  note?: string;
  createdAt: string;
  paidAt?: string; // يُملأ لما الدين يتسدّد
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
  product: Product;
  quantity: number;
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
