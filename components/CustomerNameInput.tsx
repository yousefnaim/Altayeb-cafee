"use client";

import { Input } from "@/components/ui/Input";
import type { Customer } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Phone, User } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

interface Props {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  customers: Customer[];
  placeholder?: string;
}

/**
 * خانة اسم الزبون مع اقتراحات — تفلتر الزبائن الموجودين أثناء الكتابة
 * وتسمح باختيار اسم موجود أو كتابة اسم جديد.
 */
export function CustomerNameInput({
  id,
  value,
  onChange,
  customers,
  placeholder,
}: Props) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const wrapRef = useRef<HTMLDivElement>(null);

  const matches = useMemo(() => {
    const q = value.trim().toLowerCase();
    const list = q
      ? customers.filter((c) => c.name.toLowerCase().includes(q))
      : customers;
    return list.slice(0, 8);
  }, [customers, value]);

  // إغلاق عند النقر خارج المكوّن
  useEffect(() => {
    function onDocDown(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, []);

  useEffect(() => setHighlight(0), [value, open]);

  function select(name: string) {
    onChange(name);
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open || matches.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => (h + 1) % matches.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => (h - 1 + matches.length) % matches.length);
    } else if (e.key === "Enter") {
      const picked = matches[highlight];
      if (picked) {
        e.preventDefault();
        select(picked.name);
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={wrapRef} className="relative">
      <Input
        id={id}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
      />

      {open && matches.length > 0 && (
        <ul className="absolute z-30 mt-1 w-full max-h-60 overflow-y-auto rounded-[var(--radius)] border border-border bg-card shadow-lg animate-fade-in py-1">
          {matches.map((c, i) => (
            <li key={c.id}>
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  select(c.name);
                }}
                onMouseEnter={() => setHighlight(i)}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2 text-right transition-colors",
                  i === highlight ? "bg-muted" : "hover:bg-muted"
                )}
              >
                <span className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <User size={15} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold text-sm text-foreground truncate">
                    {c.name}
                  </span>
                  {c.phone && (
                    <span className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Phone size={11} /> {c.phone}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
