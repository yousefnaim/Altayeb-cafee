"use client";

import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/lib/store";
import { useState } from "react";

interface Props {
  customer: {
    id: string;
    name: string;
    phone?: string;
    balance?: number;
  } | null;
  onClose: () => void;
  onDone?: () => void;
}

/** نافذة تعديل بيانات زبون — تصحيح الاسم أو التلفون أو الرصيد */
export function CustomerEditModal({ customer, onClose, onDone }: Props) {
  const { updateCustomer, setCustomerBalance } = useStore();
  const toast = useToast();
  const currentBalance = customer?.balance ?? 0;
  // النافذة تُعاد تركيبها بمفتاح الزبون (key) فالحقول تبدأ ببياناته الحالية
  const [name, setName] = useState(customer?.name ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [balance, setBalance] = useState(String(currentBalance || ""));
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (!customer) return;
    const trimmed = name.trim();
    if (!trimmed) {
      toast("الاسم مطلوب", "error");
      return;
    }
    const nextBalance = +balance;
    if (!Number.isFinite(nextBalance) || nextBalance < 0) {
      toast("اكتب رصيد صحيح (صفر أو أكثر)", "error");
      return;
    }
    setSaving(true);
    try {
      await updateCustomer(customer.id, {
        name: trimmed,
        phone: phone.trim() || undefined,
      });
      // الرصيد صار على قيمة تانية → سجّل التسوية
      if (Math.abs(nextBalance - currentBalance) >= 0.01) {
        await setCustomerBalance(customer.id, +nextBalance.toFixed(2));
      }
      toast("تم تعديل بيانات الزبون", "success");
      onDone?.();
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "تعذّر التعديل", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={!!customer} onClose={onClose} title="تعديل الزبون">
      {customer && (
        <div className="space-y-4">
          <div>
            <Label htmlFor="edit-name">الاسم</Label>
            <Input
              id="edit-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
              placeholder="اسم الزبون"
              autoFocus
            />
          </div>

          <div>
            <Label htmlFor="edit-phone">
              التلفون{" "}
              <span className="text-muted-foreground font-normal">
                (اختياري)
              </span>
            </Label>
            <Input
              id="edit-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
              placeholder="رقم التلفون"
              inputMode="tel"
            />
          </div>

          <div>
            <Label htmlFor="edit-balance">الرصيد</Label>
            <Input
              id="edit-balance"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.5"
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
              placeholder="رصيد الزبون"
            />
          </div>

          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={onClose}
              disabled={saving}
            >
              إلغاء
            </Button>
            <Button className="flex-1" onClick={submit} disabled={saving}>
              {saving ? "جارٍ…" : "حفظ التعديل"}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
