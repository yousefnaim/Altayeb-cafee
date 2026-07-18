"use client";

import { Button } from "@/components/ui/Button";
import { Input, Label, Textarea } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { formatMoney } from "@/lib/format";
import { useStore } from "@/lib/store";
import { PiggyBank, Wallet } from "lucide-react";
import { useState } from "react";

interface Props {
  customer: { id: string; name: string } | null;
  currentBalance: number;
  outstandingDebt?: number; // دين الزبون المتبقّي — بينسدّد تلقائياً عند الشحن
  onClose: () => void;
  onDone?: () => void;
}

/** نافذة شحن رصيد — بتضيف مبلغ، بيسدّد الدين تلقائياً والباقي بيصير رصيد */
export function DepositModal({
  customer,
  currentBalance,
  outstandingDebt = 0,
  onClose,
  onDone,
}: Props) {
  const { addDeposit } = useStore();
  const toast = useToast();
  // النافذة تُعاد تركيبها بمفتاح الزبون (key) فالحقول تبدأ فاضية كل مرة
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const value = +amount || 0;
  const debt = Math.max(0, outstandingDebt);

  // معاينة النتيجة (السيرفر هو المرجع النهائي)
  const available = currentBalance + value;
  const settled = Math.min(available, debt);
  const resultBalance = available - settled;

  async function submit() {
    if (!customer) return;
    if (!Number.isFinite(value) || value <= 0) {
      toast("اكتب مبلغ صحيح أكبر من صفر", "error");
      return;
    }
    setSaving(true);
    try {
      const res = await addDeposit(
        customer.id,
        +value.toFixed(2),
        note.trim() || undefined
      );
      if (res.settledDebt > 0) {
        toast(
          `شحنّا ${formatMoney(value)} — سدّدنا ${formatMoney(
            res.settledDebt
          )} دين، والرصيد صار ${formatMoney(res.newBalance)}`,
          "success"
        );
      } else {
        toast(`تم شحن ${formatMoney(value)} لرصيد ${customer.name}`, "success");
      }
      onDone?.();
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "تعذّر شحن الرصيد", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={!!customer} onClose={onClose} title="شحن رصيد">
      {customer && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 bg-muted/50 rounded-[var(--radius)] p-3">
            <span className="w-11 h-11 rounded-full bg-primary/10 text-primary flex items-center justify-center text-lg font-extrabold shrink-0">
              {customer.name.charAt(0)}
            </span>
            <div className="flex-1 min-w-0">
              <div className="font-extrabold text-foreground truncate">
                {customer.name}
              </div>
              <div className="text-xs text-muted-foreground flex items-center gap-3 flex-wrap">
                <span className="inline-flex items-center gap-1">
                  <Wallet size={12} /> الرصيد: {formatMoney(currentBalance)}
                </span>
                {debt > 0 && (
                  <span className="inline-flex items-center gap-1 text-danger">
                    دين: {formatMoney(debt)}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div>
            <Label htmlFor="deposit-amount">المبلغ</Label>
            <Input
              id="deposit-amount"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.5"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
              }}
              placeholder="مثلاً ٥٠"
              autoFocus
            />
            {value > 0 && (
              <div className="text-xs mt-1.5 space-y-0.5">
                {settled > 0 && (
                  <p className="text-muted-foreground">
                    بينسدّد من الدين:{" "}
                    <span className="font-bold text-danger">
                      {formatMoney(settled)}
                    </span>
                  </p>
                )}
                <p className="text-muted-foreground">
                  الرصيد بعد الشحن:{" "}
                  <span className="font-bold text-success">
                    {formatMoney(resultBalance)}
                  </span>
                </p>
              </div>
            )}
          </div>

          <div>
            <Label htmlFor="deposit-note">
              ملاحظة{" "}
              <span className="text-muted-foreground font-normal">(اختياري)</span>
            </Label>
            <Textarea
              id="deposit-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ملاحظة على الشحنة"
              rows={2}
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
            <Button
              variant="success"
              className="flex-1"
              onClick={submit}
              disabled={saving}
            >
              <PiggyBank size={16} />
              {saving ? "جارٍ…" : "شحن الرصيد"}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
