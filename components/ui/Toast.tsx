"use client";

import { CheckCircle2, Info, XCircle } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";

type ToastType = "success" | "error" | "info";
interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}

const ToastContext = createContext<{
  toast: (message: string, type?: ToastType) => void;
} | null>(null);

let counter = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const toast = useCallback((message: string, type: ToastType = "success") => {
    const id = ++counter;
    setItems((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="fixed top-5 left-1/2 -translate-x-1/2 z-[100] flex flex-col gap-2 items-center">
        {items.map((t) => (
          <div
            key={t.id}
            className="flex items-center gap-2.5 bg-card border border-border shadow-[var(--shadow-lg)] rounded-[var(--radius)] px-4 py-3 text-[15px] font-semibold animate-toast-in min-w-[240px]"
          >
            {t.type === "success" && (
              <CheckCircle2 className="text-success shrink-0" size={20} />
            )}
            {t.type === "error" && (
              <XCircle className="text-danger shrink-0" size={20} />
            )}
            {t.type === "info" && (
              <Info className="text-primary shrink-0" size={20} />
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx.toast;
}
