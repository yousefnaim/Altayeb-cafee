/**
 * محرك المزامنة — يفرغ outbox بالترتيب (FIFO) مع backoff وsingle-flight.
 *  • بينضرب لما يرجع النت، عند بدء التطبيق، وكل ٣٠ ثانية لو في طابور معلّق.
 *  • بيمشي واحد تلو الآخر — التسلسل مهم للأرصدة والديون.
 *  • 2xx → احذف. 4xx (غير 401) → علّم failed. 5xx/شبكة → backoff. 401 → أوقف.
 *  • idempotent على السيرفر (upsert onConflict:id)، فإعادة الإرسال آمنة.
 */

import { useEffect, useState } from "react";
import { connectivity } from "./connectivity";
import {
  countByStatus,
  listPendingSales,
  removeSale,
  updateSale,
  type PendingSale,
} from "./offline-db";

export interface PendingCounts {
  pending: number;
  failed: number;
}

const POLL_INTERVAL_MS = 30_000; // كل ٣٠ ثانية لو في معلّق
const MAX_ATTEMPTS = 5;
const REQUEST_TIMEOUT_MS = 15_000;

/** backoff تصاعدي بالثواني حسب رقم المحاولة (٠-indexed) */
const BACKOFF_MS = [5_000, 15_000, 60_000, 180_000, 600_000];

type CountListener = (counts: PendingCounts) => void;
type EventListener = (evt: SyncEvent) => void;

export type SyncEvent =
  | { type: "uploaded"; sale: unknown }
  | { type: "failed"; id: string; reason: string }
  | { type: "session-expired" }
  | { type: "drained"; count: number };

class SyncEngine {
  private countListeners = new Set<CountListener>();
  private eventListeners = new Set<EventListener>();
  private running = false;
  private started = false;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private currentCounts: PendingCounts = { pending: 0, failed: 0 };
  private nextAttemptAt = 0;
  private paused = false;

  onCountChange(fn: CountListener): () => void {
    this.countListeners.add(fn);
    return () => this.countListeners.delete(fn);
  }

  onEvent(fn: EventListener): () => void {
    this.eventListeners.add(fn);
    return () => this.eventListeners.delete(fn);
  }

  private emit(evt: SyncEvent) {
    for (const fn of this.eventListeners) fn(evt);
  }

  async refreshCount(): Promise<PendingCounts> {
    const c = await countByStatus();
    const changed =
      c.pending !== this.currentCounts.pending ||
      c.failed !== this.currentCounts.failed;
    if (changed) {
      this.currentCounts = c;
      for (const fn of this.countListeners) fn(c);
    }
    return c;
  }

  getCounts(): PendingCounts {
    return this.currentCounts;
  }

  /** إعادة محاولة فاتورة فاشلة يدوياً — يرجع counter لصفر ويشغّل الرافع */
  async retrySale(id: string): Promise<void> {
    await updateSale(id, { status: "pending", attempts: 0, lastError: undefined });
    await this.refreshCount();
    this.nextAttemptAt = 0; // ألغِ الـ backoff
    this.trigger();
  }

  /** حذف فاتورة فاشلة نهائياً — لا رجعة، والبيانات تضيع */
  async discardSale(id: string): Promise<void> {
    await removeSale(id);
    await this.refreshCount();
  }

  /** يوقف المزامنة (مثلاً بعد 401) لحد ما تنستدعى resume */
  pause() {
    this.paused = true;
  }

  resume() {
    this.paused = false;
    this.trigger();
  }

  /** يبدأ الاستماع + timer — آمن يُستدعى مرات كثيرة */
  start() {
    if (this.started) return;
    this.started = true;

    connectivity.subscribe((online) => {
      if (online) this.trigger();
    });

    // نبضة دورية — فقط لما في طابور فعال (pending فقط، مش failed)
    this.pollTimer = setInterval(() => {
      if (this.currentCounts.pending > 0) this.trigger();
    }, POLL_INTERVAL_MS);

    // تحديث العدّ الأولي + محاولة رفع
    this.refreshCount().then((c) => {
      if (c.pending > 0) this.trigger();
    });
  }

  /** يحاول تفريغ الطابور — لو محرك آخر شغّال، بيرجع فوراً (single-flight) */
  async trigger(): Promise<void> {
    if (this.running || this.paused) return;
    if (!connectivity.isOnline()) return;
    if (Date.now() < this.nextAttemptAt) return;
    this.running = true;
    try {
      await this.drain();
    } finally {
      this.running = false;
    }
  }

  private async drain(): Promise<void> {
    const pending = await listPendingSales();
    if (pending.length === 0) {
      await this.refreshCount();
      return;
    }

    // FIFO strict — لو فشلت وحدة، وقف عشان ما نغيّر الترتيب
    const initialCount = pending.length;
    let uploaded = 0;

    for (const sale of pending) {
      // تخطّى الفواتير المعلّمة failed نهائياً (تنتظر مراجعة يدوية)
      if (sale.status === "failed") continue;

      const result = await this.uploadOne(sale);
      if (result === "uploaded") {
        uploaded += 1;
        continue;
      }
      if (result === "session-expired") {
        this.pause();
        this.emit({ type: "session-expired" });
        break;
      }
      if (result === "retry-later") {
        // backoff قبل المحاولة القادمة — والباقي بيضل بالطابور
        const idx = Math.min(sale.attempts, BACKOFF_MS.length - 1);
        this.nextAttemptAt = Date.now() + BACKOFF_MS[idx];
        break;
      }
      // "failed" → علّمت داخلياً، أكمل للتالي
    }

    const finalCounts = await this.refreshCount();
    if (uploaded > 0 && finalCounts.pending < initialCount) {
      this.emit({ type: "drained", count: uploaded });
    }
  }

  private async uploadOne(
    sale: PendingSale
  ): Promise<"uploaded" | "failed" | "retry-later" | "session-expired"> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sale.payload),
        signal: ctrl.signal,
      });

      if (res.ok) {
        const body = await res.json().catch(() => null);
        await removeSale(sale.id);
        this.emit({ type: "uploaded", sale: body });
        return "uploaded";
      }

      if (res.status === 401) return "session-expired";

      if (res.status >= 400 && res.status < 500) {
        const body = await res.json().catch(() => ({}));
        const message = (body as { message?: string }).message ?? `HTTP ${res.status}`;
        await updateSale(sale.id, {
          status: "failed",
          lastError: message,
          attempts: sale.attempts + 1,
        });
        this.emit({ type: "failed", id: sale.id, reason: message });
        return "failed";
      }

      // 5xx → قابل للإعادة
      const attempts = sale.attempts + 1;
      const nextStatus = attempts >= MAX_ATTEMPTS ? "failed" : "pending";
      await updateSale(sale.id, {
        attempts,
        status: nextStatus,
        lastError: `HTTP ${res.status}`,
      });
      if (nextStatus === "failed") {
        this.emit({ type: "failed", id: sale.id, reason: `HTTP ${res.status}` });
        return "failed";
      }
      return "retry-later";
    } catch (err) {
      // شبكة / abort / timeout — قابل للإعادة
      const attempts = sale.attempts + 1;
      const nextStatus = attempts >= MAX_ATTEMPTS ? "failed" : "pending";
      const message = err instanceof Error ? err.message : "network error";
      await updateSale(sale.id, {
        attempts,
        status: nextStatus,
        lastError: message,
      });
      if (nextStatus === "failed") {
        this.emit({ type: "failed", id: sale.id, reason: message });
        return "failed";
      }
      return "retry-later";
    } finally {
      clearTimeout(timer);
    }
  }
}

export const syncEngine = new SyncEngine();

/**
 * Hook لعدّاد الفواتير المعلّقة/الفاشلة — reactive.
 * قيمة أولية ثابتة (0/0) لتجنّب hydration mismatch؛ العدّ الفعلي ينسحب
 * على العميل داخل useEffect.
 */
export function useSyncCounts(): PendingCounts {
  const [counts, setCounts] = useState<PendingCounts>({
    pending: 0,
    failed: 0,
  });
  useEffect(() => {
    syncEngine.start();
    setCounts(syncEngine.getCounts());
    const unsub = syncEngine.onCountChange(setCounts);
    syncEngine.refreshCount();
    return unsub;
  }, []);
  return counts;
}
