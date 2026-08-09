"use client";

import { PageSkeleton } from "@/components/skeletons";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import {
  AlertTriangle,
  BarChart3,
  ChevronsLeft,
  ChevronsRight,
  Coffee,
  HandCoins,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Users,
  Warehouse,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

const SIDEBAR_COLLAPSED_KEY = "altayeb-sidebar-collapsed";

const navItems = [
  { href: "/", label: "الرئيسية", icon: LayoutDashboard },
  { href: "/sell", label: "بيع جديد", icon: ShoppingCart, highlight: true },
  { href: "/debts", label: "الديون", icon: HandCoins },
  { href: "/customers", label: "الزبائن", icon: Users },
  { href: "/products-sold", label: "المنتجات المبيوعة", icon: ShoppingBag },
  { href: "/products", label: "المنتجات", icon: Package },
  { href: "/inventory", label: "المخزن", icon: Warehouse },
  { href: "/sales", label: "سجل المبيعات", icon: Receipt },
  { href: "/stats", label: "الإحصائيات", icon: BarChart3 },
  { href: "/settings", label: "الإعدادات", icon: Settings },
];

// صفحات ما بتقرأ من الـ store — بتنعرض فوراً بلا انتظار تحميل البيانات
const STORE_FREE_PAGES = new Set(["/settings"]);

const pageTitles: Record<string, string> = {
  "/": "الرئيسية",
  "/sell": "بيع جديد",
  "/debts": "الديون",
  "/customers": "الزبائن",
  "/products-sold": "المنتجات المبيوعة",
  "/products": "المنتجات",
  "/inventory": "المخزن",
  "/sales": "سجل المبيعات",
  "/stats": "الإحصائيات",
  "/settings": "الإعدادات",
};

function SidebarContent({
  onNavigate,
  collapsed = false,
  onToggleCollapse,
}: {
  onNavigate?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      {/* شعار + زر طي */}
      <div
        className={cn(
          "flex items-center h-16",
          collapsed ? "justify-center px-2" : "gap-3 px-4"
        )}
      >
        <div className="w-10 h-10 rounded-xl bg-[image:var(--primary-gradient)] flex items-center justify-center shrink-0 shadow-[var(--shadow-md)]">
          <Coffee size={22} className="text-primary-foreground" />
        </div>
        <div
          className={cn(
            "leading-tight min-w-0 overflow-hidden transition-all duration-200",
            collapsed ? "w-0 opacity-0" : "flex-1 opacity-100"
          )}
        >
          <div className="font-extrabold text-[17px] whitespace-nowrap">
            الطيب كافيه
          </div>
          <div className="text-xs text-sidebar-muted whitespace-nowrap">
            نظام الإدارة
          </div>
        </div>
        {onToggleCollapse && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            aria-label="طي القائمة"
            className="shrink-0 p-1.5 rounded-lg text-sidebar-foreground/70 hover:bg-white/10 hover:text-white transition-colors"
          >
            <ChevronsLeft size={18} />
          </button>
        )}
      </div>

      {onToggleCollapse && collapsed && (
        <div className="flex justify-center py-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={false}
            aria-label="توسيع القائمة"
            className="p-1.5 rounded-lg text-sidebar-foreground/70 hover:bg-white/10 hover:text-white transition-colors"
          >
            <ChevronsRight size={18} />
          </button>
        </div>
      )}

      {/* روابط */}
      <nav
        className={cn(
          "flex-1 py-3 space-y-1 overflow-y-auto overflow-x-hidden",
          collapsed ? "px-2" : "px-3"
        )}
      >
        {navItems.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              title={collapsed ? item.label : undefined}
              aria-label={collapsed ? item.label : undefined}
              className={cn(
                "group relative flex items-center rounded-[var(--radius)] font-semibold transition-all duration-200",
                collapsed
                  ? "justify-center h-11 w-full"
                  : "gap-3 px-3.5 h-11",
                active
                  ? "bg-sidebar-active text-white shadow-sm"
                  : "text-sidebar-foreground/80 hover:bg-white/10 hover:text-white",
                item.highlight && !active && "text-accent"
              )}
            >
              <Icon size={20} className="shrink-0" />
              <span
                className={cn(
                  "whitespace-nowrap overflow-hidden transition-all duration-200",
                  collapsed ? "w-0 opacity-0" : "opacity-100"
                )}
              >
                {item.label}
              </span>
              {collapsed && (
                <span
                  role="tooltip"
                  className="pointer-events-none absolute right-full top-1/2 -translate-y-1/2 mr-2 z-50 whitespace-nowrap rounded-lg bg-foreground px-2.5 py-1.5 text-xs font-semibold text-background opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100"
                >
                  {item.label}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* خروج */}
      <div className={cn(collapsed ? "p-2" : "p-3")}>
        <button
          type="button"
          onClick={logout}
          title={collapsed ? "تسجيل الخروج" : undefined}
          aria-label="تسجيل الخروج"
          className={cn(
            "group relative flex w-full items-center rounded-[var(--radius)] font-semibold text-sidebar-foreground/80 hover:bg-white/10 hover:text-white transition-all duration-200",
            collapsed ? "justify-center h-11" : "gap-3 px-3.5 h-11"
          )}
        >
          <LogOut size={20} className="shrink-0" />
          <span
            className={cn(
              "whitespace-nowrap overflow-hidden transition-all duration-200",
              collapsed ? "w-0 opacity-0" : "opacity-100"
            )}
          >
            تسجيل الخروج
          </span>
          {collapsed && (
            <span
              role="tooltip"
              className="pointer-events-none absolute right-full top-1/2 -translate-y-1/2 mr-2 z-50 whitespace-nowrap rounded-lg bg-foreground px-2.5 py-1.5 text-xs font-semibold text-background opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100"
            >
              تسجيل الخروج
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const pathname = usePathname();
  const title = pageTitles[pathname] ?? "الطيب كافيه";

  useEffect(() => {
    try {
      const stored = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
      if (stored === "true") setCollapsed(true);
    } catch {
      /* ignore */
    }
  }, []);

  function toggleCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  return (
    <div className="min-h-screen">
      {/* سايدبار ثابت — ديسكتوب */}
      <aside
        className={cn(
          "hidden lg:block fixed inset-y-0 right-0 z-30 transition-[width] duration-200 ease-out",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        <SidebarContent
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
        />
      </aside>

      {/* سايدبار موبايل — درج */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-black/40 animate-fade-in"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute inset-y-0 right-0 w-64 animate-fade-in">
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 left-4 text-white/80 hover:text-white"
              aria-label="إغلاق القائمة"
            >
              <X size={22} />
            </button>
          </div>
        </div>
      )}

      {/* المحتوى */}
      <div
        className={cn(
          "transition-[margin] duration-200 ease-out",
          collapsed ? "lg:mr-[72px]" : "lg:mr-64"
        )}
      >
        <header className="sticky top-0 z-20 h-16 bg-card/90 backdrop-blur border-b border-border flex items-center justify-between px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -mr-2 text-foreground hover:bg-muted rounded-lg"
              aria-label="فتح القائمة"
            >
              <Menu size={22} />
            </button>
            <h1 className="text-xl font-extrabold text-foreground">{title}</h1>
          </div>
          <Link
            href="/sell"
            className="hidden sm:inline-flex items-center gap-2 h-10 px-4 rounded-[var(--radius)] bg-[image:var(--primary-gradient)] text-primary-foreground font-semibold hover:brightness-105 transition-all duration-200 shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] active:scale-[0.97]"
          >
            <ShoppingCart size={18} />
            بيع جديد
          </Link>
        </header>

        <main className="p-4 lg:p-8 max-w-7xl mx-auto animate-fade-in">
          <MainContent>{children}</MainContent>
        </main>
      </div>
    </div>
  );
}

function MainContent({ children }: { children: ReactNode }) {
  const { loading, error } = useStore();
  const pathname = usePathname();

  if (STORE_FREE_PAGES.has(pathname)) return <>{children}</>;

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-24 gap-3">
        <div className="w-14 h-14 rounded-2xl bg-danger-bg text-danger flex items-center justify-center">
          <AlertTriangle size={28} />
        </div>
        <p className="text-lg font-bold text-foreground">{error}</p>
        <p className="text-muted-foreground max-w-md">
          تأكد إن متغيّرات البيئة مضبوطة (خاصة{" "}
          <span className="font-mono font-bold">SUPABASE_URL</span> و{" "}
          <span className="font-mono font-bold">SUPABASE_SERVICE_ROLE_KEY</span>)
          وإن قاعدة البيانات تعمل وتسمح بالاتصال من الخادم.
        </p>
      </div>
    );
  }

  if (loading) {
    return <PageSkeleton pathname={pathname} />;
  }

  return <>{children}</>;
}
