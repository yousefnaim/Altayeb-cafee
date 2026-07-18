import { cn } from "@/lib/utils";
import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-[var(--radius)] border border-input bg-card px-4 text-[15px] text-foreground",
        "placeholder:text-muted-foreground/60 transition-all duration-200",
        "focus:outline-none focus:border-primary focus:ring-4 focus:ring-ring/15 hover:border-primary/40",
        className
      )}
      {...props}
    />
  );
}

export function Textarea({
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "w-full rounded-[var(--radius)] border border-input bg-card px-4 py-3 text-[15px] text-foreground",
        "placeholder:text-muted-foreground/60 transition-all duration-200 resize-none",
        "focus:outline-none focus:border-primary focus:ring-4 focus:ring-ring/15 hover:border-primary/40",
        className
      )}
      {...props}
    />
  );
}

export function Label({
  className,
  ...props
}: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        "block text-sm font-semibold text-foreground mb-1.5",
        className
      )}
      {...props}
    />
  );
}
