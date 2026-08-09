/**
 * طبقة IndexedDB للأوفلاين — بدون تبعيات خارجية.
 *  • snapshot: نسخة محلية من (المنتجات/الفئات/الزبائن/الأرصدة) لعرض /sell أوفلاين.
 *  • outbox:   طابور الفواتير المنتظرة الرفع، مفتاحه uuid الفاتورة (idempotent).
 * كل الدوال بترجع بلا رمي — نتائج قابلة للفحص (null / فاضي) لتفادي كسر الواجهة.
 */

import type { Category, Customer, Product } from "@/lib/types";

const DB_NAME = "altayeb-offline";
const DB_VERSION = 1;
const SNAPSHOT_STORE = "snapshot";
const OUTBOX_STORE = "outbox";
const SNAPSHOT_KEY = "main";

export interface OfflineSnapshot {
  id: "main";
  products: Product[];
  categories: Category[];
  customers: Customer[];
  balances: Record<string, number>;
  savedAt: string;
}

/** جسم الطلب اللي بينبعت لـ POST /api/sales (نفس شكل SaleInput) */
export interface OutboxPayload {
  id: string;
  items: { productId: string; quantity: number; unitPrice: number }[];
  paymentStatus: "paid" | "debt";
  paymentMethod: "cash" | "palpay" | "jawwal" | "bop" | null;
  useWallet: false; // الرصيد معطّل أوفلاين
  customerName?: string;
  note?: string;
  createdAt: string;
  offline: true;
}

export type PendingStatus = "pending" | "failed";

export interface PendingSale {
  id: string;
  payload: OutboxPayload;
  createdAt: string; // لترتيب FIFO — نفس payload.createdAt
  attempts: number;
  lastError?: string;
  status: PendingStatus;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
        db.createObjectStore(SNAPSHOT_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(OUTBOX_STORE)) {
        const store = db.createObjectStore(OUTBOX_STORE, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      resolve(null);
    };
  });
  return dbPromise;
}

/** يلف طلب IDB بـ Promise ويبتلع الأخطاء (يرجع null) */
function run<T>(request: IDBRequest<T>): Promise<T | null> {
  return new Promise((resolve) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
  });
}

// ============================ Snapshot ======================================

export async function saveSnapshot(
  data: Omit<OfflineSnapshot, "id" | "savedAt">
): Promise<boolean> {
  const db = await openDB();
  if (!db) return false;
  try {
    const tx = db.transaction(SNAPSHOT_STORE, "readwrite");
    tx.objectStore(SNAPSHOT_STORE).put({
      id: SNAPSHOT_KEY,
      savedAt: new Date().toISOString(),
      ...data,
    });
    return await new Promise<boolean>((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    });
  } catch {
    return false;
  }
}

export async function readSnapshot(): Promise<OfflineSnapshot | null> {
  const db = await openDB();
  if (!db) return null;
  try {
    const tx = db.transaction(SNAPSHOT_STORE, "readonly");
    const result = await run<OfflineSnapshot>(
      tx.objectStore(SNAPSHOT_STORE).get(SNAPSHOT_KEY) as IDBRequest<OfflineSnapshot>
    );
    return result ?? null;
  } catch {
    return null;
  }
}

// ============================ Outbox ========================================

export async function enqueueSale(payload: OutboxPayload): Promise<boolean> {
  const db = await openDB();
  if (!db) return false;
  const entry: PendingSale = {
    id: payload.id,
    payload,
    createdAt: payload.createdAt,
    attempts: 0,
    status: "pending",
  };
  try {
    const tx = db.transaction(OUTBOX_STORE, "readwrite");
    tx.objectStore(OUTBOX_STORE).put(entry);
    return await new Promise<boolean>((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    });
  } catch {
    return false;
  }
}

/** كل الفواتير المخزّنة، مرتبة FIFO حسب createdAt الصاعد */
export async function listPendingSales(): Promise<PendingSale[]> {
  const db = await openDB();
  if (!db) return [];
  try {
    const tx = db.transaction(OUTBOX_STORE, "readonly");
    const store = tx.objectStore(OUTBOX_STORE);
    const index = store.index("createdAt");
    return await new Promise<PendingSale[]>((resolve) => {
      const req = index.getAll();
      req.onsuccess = () => resolve((req.result as PendingSale[]) ?? []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function countPending(): Promise<number> {
  const db = await openDB();
  if (!db) return 0;
  try {
    const tx = db.transaction(OUTBOX_STORE, "readonly");
    return await new Promise<number>((resolve) => {
      const req = tx.objectStore(OUTBOX_STORE).count();
      req.onsuccess = () => resolve(req.result ?? 0);
      req.onerror = () => resolve(0);
    });
  } catch {
    return 0;
  }
}

/** عدّ مفصّل حسب الحالة — يفرّق بين الفواتير قيد المحاولة والفواتير الفاشلة */
export async function countByStatus(): Promise<{
  pending: number;
  failed: number;
}> {
  const all = await listPendingSales();
  return {
    pending: all.filter((s) => s.status === "pending").length,
    failed: all.filter((s) => s.status === "failed").length,
  };
}

/** الفواتير الفاشلة فقط — للمراجعة اليدوية */
export async function listFailedSales(): Promise<PendingSale[]> {
  const all = await listPendingSales();
  return all.filter((s) => s.status === "failed");
}

export async function removeSale(id: string): Promise<boolean> {
  const db = await openDB();
  if (!db) return false;
  try {
    const tx = db.transaction(OUTBOX_STORE, "readwrite");
    tx.objectStore(OUTBOX_STORE).delete(id);
    return await new Promise<boolean>((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

/** يحدّث سجل موجود — لعدّ المحاولات وتسجيل آخر خطأ */
export async function updateSale(
  id: string,
  patch: Partial<Pick<PendingSale, "attempts" | "lastError" | "status">>
): Promise<boolean> {
  const db = await openDB();
  if (!db) return false;
  try {
    const tx = db.transaction(OUTBOX_STORE, "readwrite");
    const store = tx.objectStore(OUTBOX_STORE);
    const existing = await new Promise<PendingSale | null>((resolve) => {
      const req = store.get(id);
      req.onsuccess = () => resolve((req.result as PendingSale) ?? null);
      req.onerror = () => resolve(null);
    });
    if (!existing) return false;
    store.put({ ...existing, ...patch });
    return await new Promise<boolean>((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

/**
 * يمسح كل النسخة المحلية (snapshot + outbox) — يُستدعى بعد تصفير بيانات
 * السيرفر عشان ما يرجع الطابور يرفع فواتير محذوفة ولا تظهر بيانات قديمة.
 */
export async function clearLocalData(): Promise<boolean> {
  const db = await openDB();
  if (!db) return false;
  try {
    const tx = db.transaction([SNAPSHOT_STORE, OUTBOX_STORE], "readwrite");
    tx.objectStore(SNAPSHOT_STORE).clear();
    tx.objectStore(OUTBOX_STORE).clear();
    return await new Promise<boolean>((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    });
  } catch {
    return false;
  }
}

/** يطلب تخزيناً دائماً — يقلل احتمال أن يمسح المتصفح البيانات تلقائياً */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) {
    return false;
  }
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
