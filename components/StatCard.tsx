import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";

type Tone = "primary" | "success" | "danger" | "warning";

const toneStyles: Record<Tone, { bg: string; text: string }> = {
  primary: { bg: "bg-primary-soft", text: "text-primary" },
  success: { bg: "bg-success-bg", text: "text-success" },
  danger: { bg: "bg-danger-bg", text: "text-danger" },
  warning: { bg: "bg-warning-bg", text: "text-warning" },
};

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = "primary",
  hint,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  tone?: Tone;
  hint?: string;
}) {
  const s = toneStyles[tone];
  return (
    <Card className="p-4 sm:p-5 flex items-center gap-3.5">
      <div
        className={cn(
          "w-11 h-11 rounded-xl flex items-center justify-center shrink-0",
          s.bg,
          s.text
        )}
      >
        <Icon size={22} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[13px] text-muted-foreground font-semibold truncate">
          {label}
        </div>
        <div className="text-xl font-extrabold text-foreground tabular-nums truncate leading-tight mt-0.5">
          {value}
        </div>
        {hint && (
          <div className="text-xs text-muted-foreground mt-0.5 truncate">{hint}</div>
        )}
      </div>
    </Card>
  );
}
