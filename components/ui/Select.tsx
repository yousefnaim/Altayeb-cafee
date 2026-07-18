"use client";

import { cn } from "@/lib/utils";
import { Check, ChevronDown } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export interface SelectOption {
  value: string;
  label: string;
  icon?: ReactNode;
}

interface SelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

export function Select({
  id,
  value,
  onChange,
  options,
  placeholder = "اختر…",
  className,
  disabled = false,
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0, openUp: false });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selected = options.find((o) => o.value === value);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;

    function updatePos() {
      const el = triggerRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const gap = 8;
      const spaceBelow = window.innerHeight - r.bottom;
      const menuH = Math.min(260, options.length * 48 + 16);
      const openUp = spaceBelow < menuH + gap && r.top > spaceBelow;
      setPos({
        top: openUp ? r.top - menuH - gap : r.bottom + gap,
        left: r.left,
        width: r.width,
        openUp,
      });
    }

    updatePos();
    window.addEventListener("resize", updatePos);
    window.addEventListener("scroll", updatePos, true);
    return () => {
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos, true);
    };
  }, [open, options.length]);

  useEffect(() => {
    if (!open) return;

    function onDoc(e: MouseEvent) {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || listRef.current?.contains(t)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function pick(v: string) {
    onChange(v);
    setOpen(false);
    triggerRef.current?.focus();
  }

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => !disabled && setOpen((o) => !o)}
        className={cn(
          "h-11 w-full rounded-[var(--radius)] border border-input bg-card px-3.5 text-[15px] text-foreground",
          "inline-flex items-center gap-2.5 text-start",
          "transition-[border-color,box-shadow] duration-150 ease-out hover:border-primary/40",
          "focus:outline-none focus:border-primary focus:ring-4 focus:ring-ring/15",
          open && "border-primary ring-4 ring-ring/15",
          disabled && "opacity-50 pointer-events-none",
          className
        )}
      >
        {selected?.icon != null && (
          <span className="text-xl leading-none shrink-0">{selected.icon}</span>
        )}
        <span
          className={cn(
            "flex-1 truncate font-medium",
            !selected && "text-muted-foreground/70 font-normal"
          )}
        >
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown
          size={18}
          className={cn(
            "shrink-0 text-muted-foreground transition-transform duration-150 ease-out",
            open && "rotate-180 text-primary"
          )}
        />
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            ref={listRef}
            id={listId}
            role="listbox"
            aria-labelledby={id}
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: pos.width,
              zIndex: 80,
            }}
            className={cn(
              "max-h-[260px] overflow-y-auto rounded-[var(--radius)] border border-border bg-card p-2 shadow-xl",
              "animate-select-in",
              pos.openUp ? "origin-bottom" : "origin-top"
            )}
          >
            {options.length === 0 ? (
              <div className="px-3.5 py-3 text-sm text-muted-foreground">
                لا توجد خيارات
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                {options.map((o) => {
                  const isSelected = o.value === value;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => pick(o.value)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-[calc(var(--radius)-4px)] px-3.5 py-2.5 text-[15px] text-start",
                        "transition-colors duration-75 ease-out",
                        isSelected
                          ? "bg-primary text-primary-foreground"
                          : "text-foreground hover:bg-primary-soft hover:text-primary active:bg-muted"
                      )}
                    >
                      {o.icon != null && (
                        <span className="text-xl leading-none shrink-0">
                          {o.icon}
                        </span>
                      )}
                      <span className="flex-1 truncate font-medium">{o.label}</span>
                      {isSelected && (
                        <Check size={16} className="shrink-0 opacity-90" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}
