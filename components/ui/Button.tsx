import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost" | "success" | "danger" | "outline";
type Size = "sm" | "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary:
    "text-primary-foreground bg-[image:var(--primary-gradient)] shadow-[var(--shadow-sm)] hover:shadow-[var(--shadow-md)] hover:brightness-105",
  secondary:
    "bg-muted text-foreground hover:bg-primary-soft hover:text-primary",
  ghost: "bg-transparent text-foreground hover:bg-muted",
  outline:
    "bg-card border border-border text-foreground hover:bg-muted hover:border-primary/40",
  success: "bg-success text-white hover:brightness-95 shadow-[var(--shadow-sm)]",
  danger: "bg-danger text-white hover:brightness-95 shadow-[var(--shadow-sm)]",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-sm gap-1.5",
  md: "h-11 px-5 text-[15px] gap-2",
  lg: "h-13 px-6 text-base gap-2.5",
  icon: "h-10 w-10",
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: Props) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center rounded-[var(--radius)] font-semibold transition-all duration-200 cursor-pointer select-none",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        "disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed active:scale-[0.97]",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}
