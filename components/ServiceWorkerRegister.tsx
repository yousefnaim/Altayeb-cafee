"use client";

import { useEffect } from "react";

/**
 * تسجيل الـ Service Worker مرة وحدة عند تحميل الشيل.
 * - updateViaCache:'none' يمنع المتصفح من تخزين /sw.js نفسه.
 * - عند تحديث SW (deploy جديد) skipWaiting → controllerchange → reload تلقائي.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;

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
