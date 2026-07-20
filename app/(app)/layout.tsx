import { AppShell } from "@/components/AppShell";
import { OfflineBanner } from "@/components/OfflineBanner";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { StoreProvider } from "@/lib/store";
import { ToastProvider } from "@/components/ui/Toast";
import type { ReactNode } from "react";

export default function AppGroupLayout({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <StoreProvider>
        <ServiceWorkerRegister />
        <OfflineBanner />
        <AppShell>{children}</AppShell>
      </StoreProvider>
    </ToastProvider>
  );
}
