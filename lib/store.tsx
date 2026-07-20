"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  CartLine,
  Category,
  Customer,
  PaymentMethod,
  PaymentStatus,
  Product,
  Sale,
} from "./types";
import {
  enqueueSale,
  readSnapshot,
  requestPersistentStorage,
  saveSnapshot,
  type OutboxPayload,
} from "./offline-db";
import { connectivity } from "./connectivity";
import { syncEngine } from "./sync-engine";
import { lineUnitPrice, lineSubtotal } from "./types";

/** نتيجة شحن الرصيد — كم دين انسدّد تلقائياً والرصيد الجديد */
export interface DepositResult {
  settledDebt: number;
  newBalance: number;
}

export interface NewSaleInput {
  lines: CartLine[];
  paymentStatus: PaymentStatus; // حالة الباقي بعد السحب من الرصيد
  paymentMethod?: PaymentMethod | null; // وسيلة الدفع النقدي (السيرفر يحسمها)
  useWallet?: boolean; // اسحب من رصيد الزبون المدفوع مسبقاً
  customerName?: string;
  note?: string;
}

interface StoreValue {
  categories: Category[];
  products: Product[];
  customers: Customer[];
  sales: Sale[];
  balances: Record<string, number>; // customerId → الرصيد الحالي
  loading: boolean;
  error: string | null;
  addLegacyDebt: (
    customerName: string,
    amount: number,
    note?: string
  ) => Promise<void>;
  // مبيعات — بترجع علم يبيّن هل رُفعت لحظياً ولا اتحطّت في outbox
  addSale: (input: NewSaleInput) => Promise<{ offline: boolean }>;
  updateSale: (id: string, input: NewSaleInput) => Promise<void>;
  deleteSale: (id: string) => Promise<void>;
  settleCustomerDebt: (
    customerId: string,
    paymentMethod: PaymentMethod,
    amount: number
  ) => Promise<{ applied: number; remainingDebt: number }>;
  // زبائن
  addCustomer: (name: string, phone?: string) => Promise<void>;
  updateCustomer: (
    id: string,
    data: { name: string; phone?: string }
  ) => Promise<void>;
  deleteCustomer: (id: string) => Promise<void>;
  // شحن رصيد — بيسدّد الدين تلقائياً والباقي بيصير رصيد
  addDeposit: (
    customerId: string,
    amount: number,
    note?: string
  ) => Promise<DepositResult>;
  // تعديل الرصيد لقيمة محددة (تصحيح يدوي)
  setCustomerBalance: (customerId: string, balance: number) => Promise<void>;
  // منتجات
  addProduct: (data: Omit<Product, "id" | "createdAt" | "updatedAt">) => Promise<void>;
  updateProduct: (id: string, data: Partial<Product>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  // فئات
  addCategory: (data: Omit<Category, "id" | "createdAt">) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
}

const StoreContext = createContext<StoreValue | null>(null);

const JSON_HEADERS = { "Content-Type": "application/json" };

/** جلب JSON مع رمي خطأ عند الفشل */
async function fetchJSON<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`فشل تحميل ${url}`);
  return res.json();
}

/** إرسال تعديل (POST/PUT/PATCH/DELETE) مع رمي رسالة الخطأ من السيرفر */
async function mutate(
  url: string,
  method: string,
  body?: unknown
): Promise<void> {
  const res = await fetch(url, {
    method,
    headers: body ? JSON_HEADERS : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message ?? "حدث خطأ");
  }
}

/** نفس mutate بس بترجّع جسم الرد (JSON) عند النجاح */
async function mutateJSON<T>(
  url: string,
  method: string,
  body?: unknown
): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? JSON_HEADERS : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message ?? "حدث خطأ");
  }
  return res.json() as Promise<T>;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [balances, setBalances] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    const data = await fetchJSON<Category[]>("/api/categories");
    setCategories(Array.isArray(data) ? data : []);
  }, []);
  const loadProducts = useCallback(async () => {
    const data = await fetchJSON<Product[]>("/api/products");
    setProducts(Array.isArray(data) ? data : []);
  }, []);
  const loadCustomers = useCallback(async () => {
    const data = await fetchJSON<Customer[]>("/api/customers");
    setCustomers(Array.isArray(data) ? data : []);
  }, []);
  const loadSales = useCallback(async () => {
    const data = await fetchJSON<Sale[]>("/api/sales");
    setSales(Array.isArray(data) ? data : []);
  }, []);
  const loadBalances = useCallback(async () => {
    const data = await fetchJSON<{ customerId: string; balance: number }[]>(
      "/api/customers/balances"
    );
    const map: Record<string, number> = {};
    if (Array.isArray(data)) {
      for (const b of data) map[b.customerId] = b.balance;
    }
    setBalances(map);
  }, []);

  // التحميل الأولي — أونلاين من السيرفر، ولو فشل نستعمل snapshot أوفلاين
  useEffect(() => {
    (async () => {
      // خزّن دائم عشان المتصفح ما يمسح الطابور تلقائياً
      requestPersistentStorage();

      try {
        await Promise.all([
          loadCategories(),
          loadProducts(),
          loadCustomers(),
          loadSales(),
          loadBalances(),
        ]);
        // خزّن snapshot خفيف لصفحة البيع الأوفلاين
        // (بيقرأ الحالة الحالية من الـ state الجديد بعد ما ثبتت setter-ات React)
      } catch {
        // فشل التحميل من السيرفر — جرّب snapshot المحلي عشان /sell يشتغل أوفلاين
        const snap = await readSnapshot();
        if (snap) {
          setCategories(snap.categories);
          setProducts(snap.products);
          setCustomers(snap.customers);
          setBalances(snap.balances);
          // ما بنعبّي sales لأن التقارير محتاجة نت أصلاً
        } else {
          setError("تعذّر تحميل البيانات — تأكد من إعداد قاعدة البيانات");
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [loadCategories, loadProducts, loadCustomers, loadSales, loadBalances]);

  // كلما اتحدّثت المنتجات/الفئات/الزبائن/الأرصدة، نحدّث snapshot الأوفلاين
  useEffect(() => {
    if (loading) return;
    if (products.length === 0 && categories.length === 0) return;
    saveSnapshot({ products, categories, customers, balances });
  }, [products, categories, customers, balances, loading]);

  const addLegacyDebt = useCallback(
    async (customerName: string, amount: number, note?: string) => {
      await mutate("/api/debts", "POST", { customerName, amount, note });
      await Promise.all([loadSales(), loadCustomers(), loadBalances()]);
    },
    [loadSales, loadCustomers, loadBalances]
  );

  const addSale = useCallback(
    async (input: NewSaleInput): Promise<{ offline: boolean }> => {
      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();

      // للأونلاين: نبعت price (السيرفر بيعيد الحساب). للأوفلاين: unitPrice (نثق فيه).
      const linesOnline = input.lines.map((l) => ({
        productId: l.product.id,
        quantity: l.quantity,
        price: l.unitPrice, // للمنتجات مفتوحة السعر فقط
      }));

      // لو أونلاين — جرّب مباشرة مع timeout
      if (connectivity.isOnline()) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 8_000);
        try {
          const res = await fetch("/api/sales", {
            method: "POST",
            headers: JSON_HEADERS,
            body: JSON.stringify({
              id,
              createdAt,
              items: linesOnline,
              paymentStatus: input.paymentStatus,
              paymentMethod: input.paymentMethod ?? null,
              useWallet: input.useWallet ?? false,
              customerName: input.customerName,
              note: input.note,
            }),
            signal: ctrl.signal,
          });
          clearTimeout(timer);
          if (res.ok) {
            await Promise.all([loadSales(), loadCustomers(), loadBalances()]);
            return { offline: false };
          }
          // 4xx غير 401 = خطأ منطقي، ارمِ فوراً — ما تخزّن في outbox
          if (res.status !== 401 && res.status >= 400 && res.status < 500) {
            const data = await res.json().catch(() => ({}));
            throw new Error(data.message ?? "حدث خطأ");
          }
          if (res.status === 401) {
            throw new Error("انتهت الجلسة — سجّل الدخول من جديد");
          }
          // 5xx → fallthrough للـ enqueue
        } catch (err) {
          clearTimeout(timer);
          // AbortError أو شبكة → fallthrough. أخطاء منطقية → ارمِ.
          const isNetworkError =
            err instanceof DOMException ||
            (err instanceof TypeError) ||
            (err instanceof Error && err.name === "AbortError");
          if (!isNetworkError) throw err;
        }
      }

      // fallback أوفلاين — الرصيد معطّل هون (المرحلة ٢ بالخطة)
      if (input.useWallet) {
        throw new Error("الدفع من الرصيد غير متاح بدون نت");
      }

      const payload: OutboxPayload = {
        id,
        createdAt,
        offline: true,
        useWallet: false,
        items: input.lines.map((l) => ({
          productId: l.product.id,
          quantity: l.quantity,
          unitPrice: lineUnitPrice(l),
        })),
        paymentStatus: input.paymentStatus,
        paymentMethod: input.paymentMethod ?? null,
        customerName: input.customerName,
        note: input.note,
      };

      const stored = await enqueueSale(payload);
      if (!stored) {
        throw new Error("تعذّر حفظ الفاتورة محلياً");
      }

      // تحديث تفاؤلي للـ sales المحلية عشان تظهر بالواجهة فوراً
      const optimistic: Sale = {
        id,
        items: input.lines.map((l) => ({
          productId: l.product.id,
          name: l.product.name,
          price: lineUnitPrice(l),
          quantity: l.quantity,
          subtotal: lineSubtotal(l),
        })),
        total: input.lines.reduce((s, l) => s + lineSubtotal(l), 0),
        walletPaid: 0,
        paymentStatus: input.paymentStatus,
        paymentMethod: input.paymentMethod ?? null,
        customerName: input.customerName,
        note: input.note,
        createdAt,
        syncedAt: null,
      };
      setSales((prev) => [optimistic, ...prev]);

      // نبّه الرافع + حدّث العدّ
      syncEngine.refreshCount();
      syncEngine.trigger();

      return { offline: true };
    },
    [loadSales, loadCustomers, loadBalances]
  );

  const updateSale = useCallback(
    async (id: string, input: NewSaleInput) => {
      await mutate(`/api/sales/${id}`, "PUT", {
        items: input.lines.map((l) => ({
          productId: l.product.id,
          quantity: l.quantity,
          // السعر يُرسل للمنتجات مفتوحة السعر فقط (السيرفر بيتحقق منها)
          price: l.unitPrice,
        })),
        paymentStatus: input.paymentStatus,
        paymentMethod: input.paymentMethod ?? null,
        customerName: input.customerName,
        note: input.note,
      });
      await Promise.all([loadSales(), loadCustomers(), loadBalances()]);
    },
    [loadSales, loadCustomers, loadBalances]
  );

  const deleteSale = useCallback(
    async (id: string) => {
      await mutate(`/api/sales/${id}`, "DELETE");
      await Promise.all([loadSales(), loadBalances()]);
    },
    [loadSales, loadBalances]
  );

  const settleCustomerDebt = useCallback(
    async (customerId: string, paymentMethod: PaymentMethod, amount: number) => {
      const value = Number(amount);
      if (!Number.isFinite(value) || value <= 0) {
        throw new Error("المبلغ غير صحيح");
      }
      const result = await mutateJSON<{ applied: number; remainingDebt: number }>(
        `/api/customers/${customerId}/settle`,
        "PATCH",
        { paymentMethod, amount: +value.toFixed(2) }
      );
      await loadSales();
      return result;
    },
    [loadSales]
  );

  const addCustomer = useCallback(
    async (name: string, phone?: string) => {
      await mutate("/api/customers", "POST", { name, phone });
      await loadCustomers();
    },
    [loadCustomers]
  );

  const updateCustomer = useCallback(
    async (id: string, data: { name: string; phone?: string }) => {
      await mutate(`/api/customers/${id}`, "PATCH", data);
      // الاسم اتغيّر بالفواتير كمان — أعد تحميل الزبائن والمبيعات
      await Promise.all([loadCustomers(), loadSales()]);
    },
    [loadCustomers, loadSales]
  );

  const deleteCustomer = useCallback(
    async (id: string) => {
      await mutate(`/api/customers/${id}`, "DELETE");
      await Promise.all([loadCustomers(), loadSales(), loadBalances()]);
    },
    [loadCustomers, loadSales, loadBalances]
  );

  const addDeposit = useCallback(
    async (customerId: string, amount: number, note?: string) => {
      const result = await mutateJSON<DepositResult>(
        `/api/customers/${customerId}/deposit`,
        "POST",
        { amount, note }
      );
      // الشحن ممكن يسدّد ديون تلقائياً → أعد تحميل المبيعات كمان
      await Promise.all([loadBalances(), loadSales()]);
      return result;
    },
    [loadBalances, loadSales]
  );

  const setCustomerBalance = useCallback(
    async (customerId: string, balance: number) => {
      await mutate(`/api/customers/${customerId}/balance`, "PATCH", { balance });
      await loadBalances();
    },
    [loadBalances]
  );

  const addProduct = useCallback(
    async (data: Omit<Product, "id" | "createdAt" | "updatedAt">) => {
      await mutate("/api/products", "POST", data);
      await loadProducts();
    },
    [loadProducts]
  );

  const updateProduct = useCallback(
    async (id: string, data: Partial<Product>) => {
      await mutate(`/api/products/${id}`, "PUT", data);
      await loadProducts();
    },
    [loadProducts]
  );

  const deleteProduct = useCallback(
    async (id: string) => {
      await mutate(`/api/products/${id}`, "DELETE");
      await loadProducts();
    },
    [loadProducts]
  );

  const addCategory = useCallback(
    async (data: Omit<Category, "id" | "createdAt">) => {
      await mutate("/api/categories", "POST", data);
      await loadCategories();
    },
    [loadCategories]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      await mutate(`/api/categories/${id}`, "DELETE");
      await loadCategories();
    },
    [loadCategories]
  );

  const value = useMemo<StoreValue>(
    () => ({
      categories,
      products,
      customers,
      sales,
      balances,
      loading,
      error,
      addLegacyDebt,
      addSale,
      updateSale,
      deleteSale,
      settleCustomerDebt,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addDeposit,
      setCustomerBalance,
      addProduct,
      updateProduct,
      deleteProduct,
      addCategory,
      deleteCategory,
    }),
    [
      categories,
      products,
      customers,
      sales,
      balances,
      loading,
      error,
      addLegacyDebt,
      addSale,
      updateSale,
      deleteSale,
      settleCustomerDebt,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addDeposit,
      setCustomerBalance,
      addProduct,
      updateProduct,
      deleteProduct,
      addCategory,
      deleteCategory,
    ]
  );

  return (
    <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}
