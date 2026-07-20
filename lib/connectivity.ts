/**
 * مراقب اتصال — أدق من navigator.onLine.
 *  • بيسمع أحداث online/offline وvisibilitychange.
 *  • probe حقيقي لـ /api/ping مع AbortController وtimeout ٥ ثواني.
 *  • pub/sub بسيط — الـ hooks بتشترك وبتعيد تصيير عند التغيّر.
 */

import { useEffect, useState } from "react";

const PROBE_URL = "/api/ping";
const PROBE_TIMEOUT_MS = 5000;

type Listener = (online: boolean) => void;

class ConnectivityMonitor {
  private online: boolean;
  private listeners = new Set<Listener>();
  private started = false;
  private probing = false;

  constructor() {
    this.online =
      typeof navigator !== "undefined" ? navigator.onLine : true;
  }

  isOnline(): boolean {
    return this.online;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private setOnline(next: boolean) {
    if (this.online === next) return;
    this.online = next;
    for (const fn of this.listeners) fn(next);
  }

  /** يبعث طلب خفيف للسيرفر — يفلتر false-positive الي navigator.onLine بيعطيه */
  async probe(): Promise<boolean> {
    if (typeof fetch === "undefined") return this.online;
    if (this.probing) return this.online;
    this.probing = true;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), PROBE_TIMEOUT_MS);
    try {
      const res = await fetch(PROBE_URL, {
        method: "GET",
        cache: "no-store",
        signal: ctrl.signal,
      });
      this.setOnline(res.ok);
      return res.ok;
    } catch {
      this.setOnline(false);
      return false;
    } finally {
      clearTimeout(timer);
      this.probing = false;
    }
  }

  /** يبدأ الاستماع للأحداث + probe أولي — آمن يُستدعى مرات كثيرة */
  start() {
    if (this.started || typeof window === "undefined") return;
    this.started = true;

    window.addEventListener("online", () => {
      this.setOnline(true);
      this.probe(); // تأكيد فعلي
    });
    window.addEventListener("offline", () => this.setOnline(false));
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") this.probe();
    });

    // probe أولي
    this.probe();
  }
}

export const connectivity = new ConnectivityMonitor();

/**
 * Hook لحالة الاتصال — بيعيد تصيير عند التغيّر.
 * قيمة أولية ثابتة (true) لتجنّب hydration mismatch؛ الحالة الفعلية تنسحب
 * على العميل داخل useEffect.
 */
export function useOnline(): boolean {
  const [online, setOnline] = useState<boolean>(true);
  useEffect(() => {
    connectivity.start();
    setOnline(connectivity.isOnline());
    return connectivity.subscribe(setOnline);
  }, []);
  return online;
}
