"use client";

import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface Props {
  page: number;
  pages: number;
  onChange: (page: number) => void;
  className?: string;
}

/** أزرار التنقّل بين الصفحات — يختفي لو في صفحة واحدة بس */
export function Pagination({ page, pages, onChange, className }: Props) {
  if (pages <= 1) return null;

  const canPrev = page > 1;
  const canNext = page < pages;

  return (
    <div
      className={cn(
        "flex items-center justify-center gap-3 pt-2",
        className
      )}
    >
      {/* السابق = يمين (RTL) */}
      <button
        type="button"
        onClick={() => canPrev && onChange(page - 1)}
        disabled={!canPrev}
        className="inline-flex items-center gap-1 h-10 px-4 rounded-[var(--radius)] border border-border bg-card font-semibold text-sm hover:bg-primary-soft hover:text-primary hover:border-primary/40 disabled:opacity-40 disabled:pointer-events-none transition-all duration-200"
        aria-label="الصفحة السابقة"
      >
        <ChevronRight size={18} />
        السابق
      </button>

      <span className="text-sm font-bold text-muted-foreground tabular-nums">
        صفحة {page} من {pages}
      </span>

      <button
        type="button"
        onClick={() => canNext && onChange(page + 1)}
        disabled={!canNext}
        className="inline-flex items-center gap-1 h-10 px-4 rounded-[var(--radius)] border border-border bg-card font-semibold text-sm hover:bg-primary-soft hover:text-primary hover:border-primary/40 disabled:opacity-40 disabled:pointer-events-none transition-all duration-200"
        aria-label="الصفحة التالية"
      >
        التالي
        <ChevronLeft size={18} />
      </button>
    </div>
  );
}
