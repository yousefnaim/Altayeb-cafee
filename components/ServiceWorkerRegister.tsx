"use client";

import { useEffect } from "react";

/**
 * تسجيل الـ Service Worker مرة وحدة عند تحميل الشيل.
 * - updateViaCache:'none' يمنع المتصفح من تخزين /sw.js نفسه.
 * - عند تحديث SW (deploy جديد) skipWaiting → controllerchange → reload تلقائي.
 *
 * ما بنسجّله بالتطوير إطلاقاً: الـ SW بيخزّن /_next/static/ بـ cache-first،
 * وبالـ dev أسماء ملفات Next ثابتة (بلا هاش) فبيضل يقدّم كود قديم للأبد
 * مهما عملت restart للسيرفر. بالإنتاج الهاش بيحل المشكلة فالتخزين آمن.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;

    // بالتطوير: فكّ تسجيل أي SW قديم وامسح كاشاته بدل ما تسجّل واحد جديد
    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        for (const r of regs) r.unregister();
      });
      if ("caches" in window) {
        caches.keys().then((keys) => {
          for (const k of keys) caches.delete(k);
        });
      }
      return;
    }

    let reloading = false;
    const onControllerChange = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      onControllerChange
    );

    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => {
        /* الفشل مقبول — الموقع بيشتغل بدون SW */
      });

    return () => {
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange
      );
    };
  }, []);

  return null;
}
