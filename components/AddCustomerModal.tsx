"use client";

import { Button } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { useStore } from "@/lib/store";
import { useState } from "react";

interface Props {
  open: boolean;
  onClose: () => void;
  onDone?: () => void;
}

/** نافذة إضافة زبون جديد يدوياً (بدون بيع) */
export function AddCustomerModal({ open, onClose, onDone }: Props) {
  const { addCustomer } = useStore();
  const toast = useToast();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit() {
    const trimmed = name.trim();
    if (!trimmed) {
      toast("الاسم مطلوب", "error");
      return;
    }
    setSaving(true);
    try {
      await addCustomer(trimmed, phone.trim() || undefined);
      toast(`تمت إضافة ${trimmed}`, "success");
      setName("");
      setPhone("");
      onDone?.();
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "تعذّرت الإضافة", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="إضافة زبون">
      <div className="space-y-4">
        <div>
          <Label htmlFor="add-name">الاسم</Label>
          <Input
            id="add-name"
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
          <Label htmlFor="add-phone">
            التلفون{" "}
            <span className="text-muted-foreground font-normal">(اختياري)</span>
          </Label>
          <Input
            id="add-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") submit();
            }}
            placeholder="رقم التلفون"
            inputMode="tel"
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
            {saving ? "جارٍ…" : "إضافة"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
