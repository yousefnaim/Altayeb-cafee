import { cn } from "@/lib/utils";
import type { HTMLAttributes } from "react";

type Tone = "success" | "danger" | "warning" | "neutral" | "primary";

const tones: Record<Tone, string> = {
  success: "bg-success-bg text-success",
  danger: "bg-danger-bg text-danger",
  warning: "bg-warning-bg text-warning",
  neutral: "bg-muted text-muted-foreground",
  primary: "bg-primary-soft text-primary",
};

interface Props extends HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
}

export function Badge({ tone = "neutral", className, ...props }: Props) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold",
        tones[tone],
        className
      )}
      {...props}
    />
  );
}
