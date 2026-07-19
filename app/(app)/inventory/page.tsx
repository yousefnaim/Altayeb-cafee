"use client";

import { ExportButton } from "@/components/ExportButton";
import { StatCard } from "@/components/StatCard";
import { StatCardSkeleton } from "@/components/skeletons/shared";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { CURRENCY } from "@/lib/config";
import { formatDateTime, formatMoney, formatNumber } from "@/lib/format";
import { computeInventoryStats } from "@/lib/inventory-stats";
import { PURCHASE_UNITS, formatUnitQty } from "@/lib/purchase-unit";
import { useStore } from "@/lib/store";
import type {
  Material,
  Purchase,
  PurchaseKind,
  PurchaseUnit,
  Sale,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Package,
  Pencil,
  Plus,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

type Range = "today" | "7" | "30" | "all";
const rangeLabels: Record<Range, string> = {
  today: "اليوم",
  "7": "آخر ٧ أيام",
  "30": "آخر ٣٠ يوم",
  all: "كل الوقت",
};

export default function InventoryPage() {
  const { products } = useStore();
  const toast = useToast();

  const [range, setRange] = useState<Range>("today");
  const [materials, setMaterials] = useState<Material[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [kind, setKind] = useState<PurchaseKind>("product");
  const [itemId, setItemId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState<PurchaseUnit>("piece");
  const [totalCost, setTotalCost] = useState("");
  const [note, setNote] = useState("");

  const [materialModal, setMaterialModal] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<Material | null>(null);
  const [matName, setMatName] = useState("");
  const [savingMaterial, setSavingMaterial] = useState(false);
  const [toDeleteMaterial, setToDeleteMaterial] = useState<Material | null>(
    null
  );

  // تعديل / حذف تسجيلة وارد
  const [editingPurchase, setEditingPurchase] = useState<Purchase | null>(null);
  const [editQty, setEditQty] = useState("");
  const [editUnit, setEditUnit] = useState<PurchaseUnit>("piece");
  const [editTotalCost, setEditTotalCost] = useState("");
  const [editNote, setEditNote] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [toDeletePurchase, setToDeletePurchase] = useState<Purchase | null>(
    null
  );

  const activeProducts = useMemo(
    () =>
      products
        .filter((p) => p.isActive)
        .sort((a, b) => a.name.localeCompare(b.name, "ar")),
    [products]
  );

  const activeMaterials = useMemo(
    () =>
      materials
        .filter((m) => m.isActive)
        .sort((a, b) => a.name.localeCompare(b.name, "ar")),
    [materials]
  );

  const itemOptions = kind === "product" ? activeProducts : activeMaterials;

  const loadMaterials = useCallback(async () => {
    try {
      const res = await fetch("/api/materials");
      if (!res.ok) throw new Error("فشل تحميل المواد");
      const data = (await res.json()) as Material[];
      setMaterials(Array.isArray(data) ? data : []);
    } catch {
      setMaterials([]);
      toast("تعذّر تحميل المواد الخام", "error");
    }
  }, [toast]);

  const load = useCallback(
    async (r: Range) => {
      setLoading(true);
      const params = new URLSearchParams();
      if (r !== "all") params.set("range", r);
      const qs = params.toString();
      const suffix = qs ? `?${qs}` : "";

      try {
        const [pRes, sRes] = await Promise.all([
          fetch(`/api/purchases${suffix}`),
          fetch(`/api/sales${suffix}`),
        ]);
        if (!pRes.ok || !sRes.ok) throw new Error("فشل التحميل");
        const [pData, sData] = await Promise.all([
          pRes.json() as Promise<Purchase[]>,
          sRes.json() as Promise<Sale[]>,
        ]);
        setPurchases(Array.isArray(pData) ? pData : []);
        setSales(Array.isArray(sData) ? sData : []);
      } catch {
        setPurchases([]);
        setSales([]);
        toast("تعذّر تحميل بيانات المخزن", "error");
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    void loadMaterials();
  }, [loadMaterials]);

  useEffect(() => {
    void load(range);
  }, [range, load]);

  // نفرّغ الاختيار لو العنصر المختار ما عاد ضمن القائمة (بدون اختيار تلقائي)
  useEffect(() => {
    if (itemId && !itemOptions.some((i) => i.id === itemId)) {
      setItemId("");
    }
  }, [itemOptions, itemId]);

  // اقتراح التكلفة الإجمالية للمنتج (تكلفة القطعة × الكمية) — بس لما العدّ بالقطعة
  useEffect(() => {
    if (kind !== "product" || unit !== "piece" || !itemId || !quantity.trim())
      return;
    const prod = activeProducts.find((p) => p.id === itemId);
    if (prod?.cost != null) {
      const qty = Number.parseInt(quantity, 10);
      if (Number.isFinite(qty) && qty > 0) {
        setTotalCost(String(+(prod.cost * qty).toFixed(2)));
      }
    }
  }, [kind, unit, itemId, activeProducts, quantity]);

  const stats = useMemo(
    () => computeInventoryStats(purchases, sales, materials, products),
    [purchases, sales, materials, products]
  );

  function switchKind(next: PurchaseKind) {
    setKind(next);
    setItemId("");
    setTotalCost("");
  }

  function openNewMaterial() {
    setEditingMaterial(null);
    setMatName("");
    setMaterialModal(true);
  }

  function openEditMaterial(m: Material) {
    setEditingMaterial(m);
    setMatName(m.name);
    setMaterialModal(true);
  }

  async function handleSaveMaterial(e: FormEvent) {
    e.preventDefault();
    const name = matName.trim();
    if (!name) {
      toast("اسم المادة مطلوب", "error");
      return;
    }
    setSavingMaterial(true);
    try {
      if (editingMaterial) {
        const res = await fetch(`/api/materials/${editingMaterial.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.message ?? "فشل التعديل");
        }
        toast("تم تعديل المادة");
      } else {
        const res = await fetch("/api/materials", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.message ?? "فشل الإضافة");
        }
        toast("تمت إضافة المادة");
      }
      setMaterialModal(false);
      await loadMaterials();
    } catch (err) {
      toast(err instanceof Error ? err.message : "فشل الحفظ", "error");
    } finally {
      setSavingMaterial(false);
    }
  }

  async function handleDeleteMaterial() {
    if (!toDeleteMaterial) return;
    try {
      const res = await fetch(`/api/materials/${toDeleteMaterial.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message ?? "فشل الحذف");
      }
      toast("تم حذف المادة");
      setToDeleteMaterial(null);
      if (kind === "material" && itemId === toDeleteMaterial.id) setItemId("");
      await loadMaterials();
    } catch (err) {
      toast(err instanceof Error ? err.message : "فشل الحذف", "error");
    }
  }

  async function handleToggleActive(m: Material) {
    try {
      const res = await fetch(`/api/materials/${m.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !m.isActive }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message ?? "فشل التحديث");
      }
      toast(m.isActive ? "تم إيقاف المادة" : "تم تفعيل المادة");
      await loadMaterials();
    } catch (err) {
      toast(err instanceof Error ? err.message : "فشل التحديث", "error");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!itemId) {
      toast(kind === "product" ? "اختر منتجاً" : "اختر مادة", "error");
      return;
    }
    const qty = Number.parseInt(quantity, 10);
    if (!Number.isFinite(qty) || qty < 1) {
      toast("الكمية غير صحيحة", "error");
      return;
    }

    // الحقل يمثّل التكلفة الإجمالية للكمية — نشتق منها سعر الوحدة
    let unitCostValue: number | undefined;
    if (totalCost.trim()) {
      const total = Number.parseFloat(totalCost);
      if (!Number.isFinite(total) || total < 0) {
        toast("التكلفة غير صحيحة", "error");
        return;
      }
      unitCostValue = total / qty;
    }

    setSaving(true);
    try {
      const body =
        kind === "product"
          ? {
              kind: "product" as const,
              productId: itemId,
              quantity: qty,
              unit,
              unitCost: unitCostValue,
              note: note.trim() || undefined,
            }
          : {
              kind: "material" as const,
              materialId: itemId,
              quantity: qty,
              unit,
              unitCost: unitCostValue,
              note: note.trim() || undefined,
            };

      const res = await fetch("/api/purchases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message ?? "فشل التسجيل");
      }
      toast("تم تسجيل الوارد");
      setItemId("");
      setQuantity("");
      setUnit("piece");
      setTotalCost("");
      setNote("");
      await load(range);
    } catch (err) {
      toast(err instanceof Error ? err.message : "فشل التسجيل", "error");
    } finally {
      setSaving(false);
    }
  }

  function openEditPurchase(p: Purchase) {
    setEditingPurchase(p);
    setEditQty(String(p.quantity));
    setEditUnit(p.unit ?? "piece");
    setEditTotalCost(p.totalCost != null ? String(p.totalCost) : "");
    setEditNote(p.note ?? "");
  }

  async function handleUpdatePurchase(e: FormEvent) {
    e.preventDefault();
    if (!editingPurchase) return;

    const qty = Number.parseInt(editQty, 10);
    if (!Number.isFinite(qty) || qty < 1) {
      toast("الكمية غير صحيحة", "error");
      return;
    }

    // الحقل إجمالي للكمية — نشتق منه سعر الوحدة
    let unitCostValue: number | undefined;
    if (editTotalCost.trim()) {
      const total = Number.parseFloat(editTotalCost);
      if (!Number.isFinite(total) || total < 0) {
        toast("التكلفة غير صحيحة", "error");
        return;
      }
      unitCostValue = total / qty;
    }

    setSavingEdit(true);
    try {
      const res = await fetch(`/api/purchases/${editingPurchase.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quantity: qty,
          unit: editUnit,
          unitCost: unitCostValue,
          note: editNote.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message ?? "فشل التعديل");
      }
      toast("تم تعديل التسجيل");
      setEditingPurchase(null);
      await load(range);
    } catch (err) {
      toast(err instanceof Error ? err.message : "فشل التعديل", "error");
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/purchases/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message ?? "فشل الحذف");
      }
      toast("تم حذف التسجيل");
      setPurchases((prev) => prev.filter((p) => p.id !== id));
      setToDeletePurchase(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : "فشل الحذف", "error");
    }
  }

  const canSubmit =
    !saving &&
    itemOptions.length > 0 &&
    !!itemId;

  return (
    <div className="space-y-6">
      <div className="flex gap-1 bg-muted rounded-[var(--radius)] p-1 w-fit">
        {(["today", "7", "30", "all"] as Range[]).map((r) => (
          <button
            key={r}
            onClick={() => setRange(r)}
            className={cn(
              "px-4 h-9 rounded-lg text-sm font-semibold transition-all",
              range === r
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {rangeLabels[r]}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <StatCardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="قطع وارد"
            value={formatNumber(stats.inQty)}
            hint={`${purchases.length} تسجيل`}
            icon={ArrowDownToLine}
            tone="success"
          />
          <StatCard
            label="تكلفة الوارد"
            value={formatMoney(stats.inCost)}
            hint="منتجات + مواد خام"
            icon={Wallet}
            tone="warning"
          />
          <StatCard
            label="قطع صادر (مبيعات)"
            value={formatNumber(stats.outQty)}
            hint={`${sales.length} عملية بيع`}
            icon={ArrowUpFromLine}
            tone="primary"
          />
          <StatCard
            label="إيراد البيع"
            value={formatMoney(stats.revenue)}
            hint="من المنتجات المباعة"
            icon={TrendingUp}
            tone="primary"
          />
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle className="flex items-center gap-2">
            <Package size={20} />
            المواد الخام
          </CardTitle>
          <Button type="button" size="sm" onClick={openNewMaterial}>
            <Plus size={16} />
            إضافة مادة
          </Button>
        </CardHeader>
        <CardContent>
          {materials.length === 0 ? (
            <p className="text-muted-foreground text-center py-6 text-sm">
              ما في مواد خام بعد — أضف جبنة، خبز، إلخ عشان تسجّل واردها
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {materials.map((m) => (
                <div
                  key={m.id}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-[var(--radius)] border border-border",
                    !m.isActive && "opacity-55"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-bold truncate">{m.name}</p>
                    <Badge tone={m.isActive ? "success" : "neutral"}>
                      {m.isActive ? "نشطة" : "موقوفة"}
                    </Badge>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditMaterial(m)}
                      className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                      aria-label="تعديل"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(m)}
                      className="px-2 py-1 rounded-lg text-xs font-bold text-muted-foreground hover:bg-muted transition-colors"
                    >
                      {m.isActive ? "إيقاف" : "تفعيل"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setToDeleteMaterial(m)}
                      className="p-2 rounded-lg text-muted-foreground hover:text-danger hover:bg-danger-bg transition-colors"
                      aria-label="حذف"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus size={20} />
            تسجيل وارد
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-1 bg-muted rounded-[var(--radius)] p-1 w-fit">
            <button
              type="button"
              onClick={() => switchKind("product")}
              className={cn(
                "px-4 h-9 rounded-lg text-sm font-semibold transition-all",
                kind === "product"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              منتج
            </button>
            <button
              type="button"
              onClick={() => switchKind("material")}
              className={cn(
                "px-4 h-9 rounded-lg text-sm font-semibold transition-all",
                kind === "material"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              مادة خام
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end"
          >
            <div className="space-y-1.5 lg:col-span-2">
              <Label htmlFor="inv-item">
                {kind === "product" ? "المنتج" : "المادة الخام"}
              </Label>
              <Select
                id="inv-item"
                value={itemId}
                onChange={setItemId}
                options={itemOptions.map((i) => ({
                  value: i.id,
                  label: i.name,
                }))}
                placeholder={
                  itemOptions.length === 0
                    ? kind === "product"
                      ? "لا توجد منتجات"
                      : "لا توجد مواد نشطة"
                    : kind === "product"
                      ? "اختر المنتج"
                      : "اختر المادة"
                }
                disabled={itemOptions.length === 0}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inv-qty">الكمية</Label>
              <Input
                id="inv-qty"
                type="number"
                min={1}
                step={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inv-unit">الوحدة</Label>
              <Select
                id="inv-unit"
                value={unit}
                onChange={(v) => setUnit(v as PurchaseUnit)}
                options={PURCHASE_UNITS.map((u) => ({
                  value: u.value,
                  label: u.single,
                }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inv-cost">
                التكلفة الإجمالية للكمية ({CURRENCY})
              </Label>
              <Input
                id="inv-cost"
                type="number"
                min={0}
                step="0.01"
                placeholder="حق الكمية كلها"
                value={totalCost}
                onChange={(e) => setTotalCost(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inv-note">ملاحظة</Label>
              <Input
                id="inv-note"
                placeholder="اختياري"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-6">
              <Button type="submit" disabled={!canSubmit}>
                <Plus size={18} />
                {saving ? "جارٍ الحفظ…" : "تسجيل الوارد"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {!loading && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Package size={20} />
                  وارد لكل صنف
                </CardTitle>
              </CardHeader>
              <CardContent>
                {stats.perItem.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">
                    ما في وارد في هالفترة
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right">
                      <thead>
                        <tr className="text-sm text-muted-foreground border-b border-border">
                          <th className="pb-2 font-semibold w-8">#</th>
                          <th className="pb-2 font-semibold">الصنف</th>
                          <th className="pb-2 font-semibold">النوع</th>
                          <th className="pb-2 font-semibold">وارد</th>
                          <th className="pb-2 font-semibold">التكلفة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {stats.perItem.map((row, i) => (
                          <tr key={row.key}>
                            <td className="py-2.5 text-sm font-bold text-muted-foreground tabular-nums">
                              {i + 1}
                            </td>
                            <td className="py-2.5 font-semibold">
                              {row.name}
                            </td>
                            <td className="py-2.5">
                              <Badge
                                tone={
                                  row.kind === "product" ? "primary" : "warning"
                                }
                              >
                                {row.kind === "product" ? "منتج" : "مادة خام"}
                              </Badge>
                            </td>
                            <td className="py-2.5 font-bold text-success">
                              {row.unit
                                ? formatUnitQty(row.inQty, row.unit)
                                : formatNumber(row.inQty)}
                            </td>
                            <td className="py-2.5 font-bold text-warning">
                              {row.inCost > 0
                                ? formatMoney(row.inCost)
                                : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp size={20} />
                  أكثر ما نباع
                </CardTitle>
              </CardHeader>
              <CardContent>
                {stats.topSold.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8 text-sm">
                    ما في مبيعات في هالفترة
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {stats.topSold.map((row, i) => (
                      <li
                        key={row.productId}
                        className="flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-muted-foreground text-sm font-bold w-5">
                            {i + 1}
                          </span>
                          <span className="truncate font-semibold">
                            {row.name}
                          </span>
                        </div>
                        <Badge tone="primary">
                          {formatNumber(row.outQty)} قطعة
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <CardTitle>سجل الوارد</CardTitle>
              {purchases.length > 0 && (
                <ExportButton
                  type="purchases"
                  params={{ range }}
                  label="تصدير الوارد"
                />
              )}
            </CardHeader>
            <CardContent>
              {purchases.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">
                  ما في تسجيلات وارد في هالفترة
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right">
                    <thead>
                      <tr className="text-sm text-muted-foreground border-b border-border">
                        <th className="pb-2 font-semibold w-8">#</th>
                        <th className="pb-2 font-semibold">الوقت</th>
                        <th className="pb-2 font-semibold">الصنف</th>
                        <th className="pb-2 font-semibold">النوع</th>
                        <th className="pb-2 font-semibold">الكمية</th>
                        <th className="pb-2 font-semibold">الإجمالي</th>
                        <th className="pb-2 font-semibold">ملاحظة</th>
                        <th className="pb-2 font-semibold w-20" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {purchases.map((p, i) => (
                        <tr key={p.id}>
                          <td className="py-2.5 text-sm font-bold text-muted-foreground tabular-nums">
                            {i + 1}
                          </td>
                          <td className="py-2.5 text-sm text-muted-foreground whitespace-nowrap">
                            {formatDateTime(p.createdAt)}
                          </td>
                          <td className="py-2.5 font-semibold">
                            {p.itemName}
                          </td>
                          <td className="py-2.5">
                            <Badge
                              tone={
                                p.kind === "product" ? "primary" : "warning"
                              }
                            >
                              {p.kind === "product" ? "منتج" : "مادة خام"}
                            </Badge>
                          </td>
                          <td className="py-2.5 font-bold">
                            {formatUnitQty(p.quantity, p.unit)}
                          </td>
                          <td className="py-2.5 font-bold">
                            {p.totalCost != null
                              ? formatMoney(p.totalCost)
                              : "—"}
                          </td>
                          <td className="py-2.5 text-sm text-muted-foreground max-w-[180px] truncate">
                            {p.note || "—"}
                          </td>
                          <td className="py-2.5">
                            <div className="flex gap-1 justify-end">
                              <button
                                type="button"
                                onClick={() => openEditPurchase(p)}
                                className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                                aria-label="تعديل التسجيل"
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setToDeletePurchase(p)}
                                className="p-2 rounded-lg text-muted-foreground hover:text-danger hover:bg-danger-bg transition-colors"
                                aria-label="حذف التسجيل"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <Modal
        open={materialModal}
        onClose={() => setMaterialModal(false)}
        title={editingMaterial ? "تعديل مادة" : "إضافة مادة خام"}
      >
        <form onSubmit={handleSaveMaterial} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="mat-name">الاسم</Label>
            <Input
              id="mat-name"
              value={matName}
              onChange={(e) => setMatName(e.target.value)}
              placeholder="مثال: جبنة فيتا"
              required
              autoFocus
            />
          </div>
          <div className="flex gap-2 justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => setMaterialModal(false)}
            >
              إلغاء
            </Button>
            <Button type="submit" disabled={savingMaterial}>
              {savingMaterial ? "جارٍ الحفظ…" : "حفظ"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!editingPurchase}
        onClose={() => setEditingPurchase(null)}
        title="تعديل تسجيل الوارد"
      >
        {editingPurchase && (
          <form onSubmit={handleUpdatePurchase} className="space-y-4">
            <div className="rounded-[var(--radius)] bg-muted px-4 py-3">
              <p className="text-sm text-muted-foreground mb-1">الصنف</p>
              <div className="flex items-center gap-2">
                <span className="font-bold">{editingPurchase.itemName}</span>
                <Badge
                  tone={
                    editingPurchase.kind === "product" ? "primary" : "warning"
                  }
                >
                  {editingPurchase.kind === "product" ? "منتج" : "مادة خام"}
                </Badge>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="edit-qty">الكمية</Label>
                <Input
                  id="edit-qty"
                  type="number"
                  min={1}
                  step={1}
                  value={editQty}
                  onChange={(e) => setEditQty(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-unit">الوحدة</Label>
                <Select
                  id="edit-unit"
                  value={editUnit}
                  onChange={(v) => setEditUnit(v as PurchaseUnit)}
                  options={PURCHASE_UNITS.map((u) => ({
                    value: u.value,
                    label: u.single,
                  }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-cost">
                  التكلفة الإجمالية للكمية ({CURRENCY})
                </Label>
                <Input
                  id="edit-cost"
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="حق الكمية كلها"
                  value={editTotalCost}
                  onChange={(e) => setEditTotalCost(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="edit-note">ملاحظة</Label>
              <Input
                id="edit-note"
                placeholder="اختياري"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingPurchase(null)}
              >
                إلغاء
              </Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit ? "جارٍ الحفظ…" : "حفظ التعديل"}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={!!toDeletePurchase}
        onClose={() => setToDeletePurchase(null)}
        title="حذف تسجيل الوارد؟"
      >
        <p className="text-muted-foreground mb-4">
          هل تريد حذف تسجيل «{toDeletePurchase?.itemName}»
          {toDeletePurchase
            ? ` (${formatUnitQty(toDeletePurchase.quantity, toDeletePurchase.unit)})`
            : ""}
          ؟ لا يمكن التراجع.
        </p>
        <div className="flex gap-2 justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => setToDeletePurchase(null)}
          >
            إلغاء
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={() =>
              toDeletePurchase && void handleDelete(toDeletePurchase.id)
            }
          >
            حذف
          </Button>
        </div>
      </Modal>

      <Modal
        open={!!toDeleteMaterial}
        onClose={() => setToDeleteMaterial(null)}
        title="حذف المادة؟"
      >
        <p className="text-muted-foreground mb-4">
          هل تريد حذف «{toDeleteMaterial?.name}»؟ سجل الوارد السابق يبقى كما هو.
        </p>
        <div className="flex gap-2 justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => setToDeleteMaterial(null)}
          >
            إلغاء
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={() => void handleDeleteMaterial()}
          >
            حذف
          </Button>
        </div>
      </Modal>
    </div>
  );
}
