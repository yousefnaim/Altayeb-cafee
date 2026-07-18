import { AnalyticsListSkeleton } from "./AnalyticsListSkeleton";
import { DashboardSkeleton } from "./DashboardSkeleton";
import { DebtsSkeleton } from "./DebtsSkeleton";
import { InventorySkeleton } from "./InventorySkeleton";
import { LoginSkeleton } from "./LoginSkeleton";
import { ProductsSkeleton } from "./ProductsSkeleton";
import { SalesSkeleton } from "./SalesSkeleton";
import { SellSkeleton } from "./SellSkeleton";
import { StatsSkeleton } from "./StatsSkeleton";

export {
  AnalyticsListSkeleton,
  DashboardSkeleton,
  DebtsSkeleton,
  InventorySkeleton,
  LoginSkeleton,
  ProductsSkeleton,
  SalesSkeleton,
  SellSkeleton,
  StatsSkeleton,
};

export function PageSkeleton({ pathname }: { pathname: string }) {
  switch (pathname) {
    case "/sell":
      return <SellSkeleton />;
    case "/debts":
      return <DebtsSkeleton />;
    case "/customers":
    case "/products-sold":
      return <AnalyticsListSkeleton />;
    case "/products":
      return <ProductsSkeleton />;
    case "/inventory":
      return <InventorySkeleton />;
    case "/sales":
      return <SalesSkeleton />;
    case "/stats":
      return <StatsSkeleton />;
    case "/":
    default:
      return <DashboardSkeleton />;
  }
}
