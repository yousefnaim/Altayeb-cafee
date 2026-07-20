"use client";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Label } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { CURRENCY } from "@/lib/config";
import { formatMoney } from "@/lib/format";
import { useStore } from "@/lib/store";
import type { Product } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  Layers,
  Pencil,
  Plus,
  Tag,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";

const CAT_COLORS = ["#fef2f2", "#ffe4e6", "#fee2e2", "#e0f2fe", "#e8f7f0", "#fce7f3", "#fecaca", "#fdf3e3"];

export default function ProductsPage() {
  const {
    products,
    categories,
    addProduct,
    updateProduct,
    deleteProduct,
    addCategory,
    deleteCategory,
  } = useStore();
  const toast = useToast();

  const [productModal, setProductModal] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [catModal, setCatModal] = useState(false);
  const [toDelete, setToDelete] = useState<Product | null>(null);

  const grouped = useMemo(() => {
    return categories.map((c) => ({
      category: c,
      items: products.filter((p) => p.categoryId === c.id),
    }));
  }, [categories, products]);

  const uncategorized = useMemo(
    () => products.filter((p) => !categories.some((c) => c.id === p.categoryId)),
    [products, categories]
  );

  function openNew() {
    setEditing(null);
    setProductModal(true);
  }
  function openEdit(p: Product) {
    setEditing(p);
    setProductModal(true);
  }

  return (
    <div className="space-y-6">
      {/* أدوات */}
      <div className="flex gap-2 flex-wrap">
        <Button onClick={openNew}>
          <Plus size={18} /> إضافة منتج
        </Button>
        <Button variant="outline" onClick={() => setCatModal(true)}>
          <Layers size={18} /> إدارة الفئات
        </Button>
        <div className="flex-1" />
        <div className="flex items-center gap-2 text-sm text-muted-foreground font-semibold">
          <Tag size={16} /> {products.length} منتج · {categories.length} فئة
        </div>
      </div>

      {/* المنتجات حسب الفئة */}
      {grouped.map(({ category, items }) => (
        <div key={category.id}>
          <div className="flex items-center gap-2 mb-3">
            <h2 className="text-lg font-extrabold text-foreground">
              {category.name}
            </h2>
            <Badge tone="neutral">{items.length}</Badge>
          </div>
          {items.length === 0 ? (
            <p className="text-sm text-muted-foreground mb-2">
              ما في منتجات بهالفئة
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {items.map((p) => (
                <ProductRow
                  key={p.id}
                  product={p}
                  onEdit={() => openEdit(p)}
                  onDelete={() => setToDelete(p)}
                />
              ))}
            </div>
          )}
        </div>
      ))}

      {uncategorized.length > 0 && (
        <div>
          <h2 className="text-lg font-extrabold text-foreground mb-3">
            غير مصنّف
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {uncategorized.map((p) => (
              <ProductRow
                key={p.id}
                product={p}
                onEdit={() => openEdit(p)}
                onDelete={() => setToDelete(p)}
              />
            ))}
          </div>
        </div>
      )}

      {/* مودال المنتج */}
      <ProductModal
        open={productModal}
        onClose={() => setProductModal(false)}
        editing={editing}
        onSubmit={async (data) => {
          try {
            if (editing) {
              await updateProduct(editing.id, data);
              toast("تم تعديل المنتج", "success");
            } else {
              await addProduct(data);
              toast("تمت إضافة المنتج", "success");
            }
            setProductModal(false);
          } catch (e) {
            toast(e instanceof Error ? e.message : "تعذّر الحفظ", "error");
          }
        }}
      />

      {/* مودال الفئات */}
      <Modal
        open={catModal}
        onClose={() => setCatModal(false)}
        title="إدارة الفئات"
      >
        <CategoriesManager
          onAdd={async (data) => {
            try {
              await addCategory(data);
              toast("تمت إضافة الفئة", "success");
            } catch (e) {
              toast(e instanceof Error ? e.message : "تعذّر الحفظ", "error");
            }
          }}
          onDelete={async (id, hasItems) => {
            if (hasItems) {
              toast("ما بتقدر تحذف فئة فيها منتجات", "error");
              return;
            }
            try {
              await deleteCategory(id);
              toast("تم حذف الفئة", "success");
            } catch (e) {
              toast(e instanceof Error ? e.message : "تعذّر الحذف", "error");
            }
          }}
        />
      </Modal>

      {/* تأكيد الحذف */}
      <Modal
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="حذف المنتج"
      >
        {toDelete && (
          <div className="space-y-4">
            <p>
              متأكد إنك بدك تحذف{" "}
              <span className="font-extrabold">{toDelete.name}</span>؟ العمليات
              القديمة رح تضل محفوظة.
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => setToDelete(null)}
              >
                إلغاء
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                onClick={async () => {
                  try {
                    await deleteProduct(toDelete.id);
                    toast("تم حذف المنتج", "success");
                    setToDelete(null);
                  } catch (e) {
                    toast(e instanceof Error ? e.message : "تعذّر الحذف", "error");
                  }
                }}
              >
                حذف
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function ProductRow({
  product,
  onEdit,
  onDelete,
}: {
  product: Product;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Card className="p-3 flex items-center gap-3">
      <div className="flex-1 min-w-0">
        <div className="font-bold text-foreground truncate flex items-center gap-2">
          {product.name}
          {!product.isActive && <Badge tone="neutral">موقوف</Badge>}
        </div>
        <div className="text-sm text-primary font-extrabold">
          {product.isOpenPrice ? (
            <>
              سعر مفتوح
              {product.price > 0 && (
                <span className="text-muted-foreground font-normal text-xs mr-2">
                  (مقترح {product.price.toFixed(2)})
                </span>
              )}
            </>
          ) : (
            <>
              {formatMoney(product.price)}
              {product.cost != null && (
                <span className="text-muted-foreground font-normal text-xs mr-2">
                  (تكلفة {product.cost.toFixed(2)})
                </span>
              )}
            </>
          )}
        </div>
      </div>
      <button
        onClick={onEdit}
        className="p-2 text-muted-foreground hover:text-primary hover:bg-muted rounded-lg"
        aria-label="تعديل"
      >
        <Pencil size={18} />
      </button>
      <button
        onClick={onDelete}
        className="p-2 text-muted-foreground hover:text-danger hover:bg-muted rounded-lg"
        aria-label="حذف"
      >
        <Trash2 size={18} />
      </button>
    </Card>
  );
}

/** صف اختيار (checkbox) بنفس ستايل النموذج */
function CheckRow({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <label className="flex items-start gap-2.5 cursor-pointer select-none">
      <span className="relative inline-flex h-5 w-5 shrink-0 items-center justify-center mt-0.5">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer absolute inset-0 z-10 cursor-pointer opacity-0"
        />
        <span
          className={cn(
            "pointer-events-none flex h-5 w-5 items-center justify-center rounded-[6px] border transition-colors",
            checked
              ? "border-primary bg-primary text-primary-foreground"
              : "border-input bg-card"
          )}
        >
          {checked && (
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
              <path
                d="M2.5 6.2L4.8 8.5L9.5 3.5"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </span>
      </span>
      <span>
        <span className="font-semibold text-[15px]">{label}</span>
        {hint && (
          <span className="block text-xs text-muted-foreground font-normal mt-0.5">
            {hint}
          </span>
        )}
      </span>
    </label>
  );
}

function ProductModal({
  open,
  onClose,
  editing,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  editing: Product | null;
  onSubmit: (data: Omit<Product, "id" | "createdAt" | "updatedAt">) => void;
}) {
  const { categories } = useStore();
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [price, setPrice] = useState("");
  const [cost, setCost] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [isOpenPrice, setIsOpenPrice] = useState(false);

  // إعادة التهيئة عند الفتح
  const [lastOpen, setLastOpen] = useState(false);
  if (open !== lastOpen) {
    setLastOpen(open);
    if (open) {
      setName(editing?.name ?? "");
      setCategoryId(editing?.categoryId ?? categories[0]?.id ?? "");
      setPrice(editing && editing.price > 0 ? String(editing.price) : "");
      setCost(editing?.cost != null ? String(editing.cost) : "");
      setIsActive(editing?.isActive ?? true);
      setIsOpenPrice(editing?.isOpenPrice ?? false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    // السعر مطلوب فقط للمنتجات ثابتة السعر
    if (!name.trim() || !categoryId || (!isOpenPrice && !price)) return;
    onSubmit({
      name: name.trim(),
      categoryId,
      price: price ? +price : 0,
      // المنتجات مفتوحة السعر بدون تكلفة (إيراد فقط)
      cost: !isOpenPrice && cost ? +cost : undefined,
      isActive,
      isOpenPrice,
    });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "تعديل منتج" : "منتج جديد"}
    >
      <form onSubmit={submit} className="space-y-4">
        <div>
          <Label htmlFor="pname">اسم المنتج</Label>
          <Input
            id="pname"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="اسم المنتج"
            autoFocus
          />
        </div>

        <div>
          <Label htmlFor="pcat">الفئة</Label>
          <Select
            id="pcat"
            value={categoryId}
            onChange={setCategoryId}
            options={categories.map((c) => ({
              value: c.id,
              label: c.name,
            }))}
            placeholder="اختر الفئة"
          />
        </div>

        <div className={cn("grid gap-3", isOpenPrice ? "grid-cols-1" : "grid-cols-2")}>
          <div>
            <Label htmlFor="pprice">
              {isOpenPrice ? (
                <>
                  سعر مقترح ({CURRENCY}){" "}
                  <span className="text-muted-foreground font-normal">
                    (اختياري)
                  </span>
                </>
              ) : (
                <>سعر البيع ({CURRENCY})</>
              )}
            </Label>
            <Input
              id="pprice"
              type="number"
              step="0.05"
              min="0"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0.50"
            />
          </div>
          {/* التكلفة مش منطقية للسعر المفتوح — بنتابع الإيراد بس */}
          {!isOpenPrice && (
            <div>
              <Label htmlFor="pcost">
                التكلفة{" "}
                <span className="text-muted-foreground font-normal">(اختياري)</span>
              </Label>
              <Input
                id="pcost"
                type="number"
                step="0.05"
                min="0"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="0.30"
              />
            </div>
          )}
        </div>

        <CheckRow
          checked={isOpenPrice}
          onChange={setIsOpenPrice}
          label="سعر مفتوح (تحدد المبلغ وقت البيع)"
          hint="للبهارات والمكسرات — بينفتح نقّاش أرقام لما تضغط عليه بصفحة البيع"
        />

        <CheckRow
          checked={isActive}
          onChange={setIsActive}
          label="منتج فعّال (يظهر بصفحة البيع)"
        />

        <div className="flex gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            className="flex-1"
            onClick={onClose}
          >
            إلغاء
          </Button>
          <Button type="submit" className="flex-1">
            {editing ? "حفظ التعديل" : "إضافة"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function CategoriesManager({
  onAdd,
  onDelete,
}: {
  onAdd: (data: { name: string; color: string }) => void;
  onDelete: (id: string, hasItems: boolean) => void;
}) {
  const { categories, products } = useStore();
  const [name, setName] = useState("");

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const color = CAT_COLORS[categories.length % CAT_COLORS.length];
    onAdd({ name: name.trim(), color });
    setName("");
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2 max-h-64 overflow-y-auto">
        {categories.map((c) => {
          const count = products.filter((p) => p.categoryId === c.id).length;
          return (
            <div
              key={c.id}
              className="flex items-center gap-3 bg-muted/50 rounded-[var(--radius)] p-2.5"
            >
              <span className="flex-1 font-bold">{c.name}</span>
              <Badge tone="neutral">{count} منتج</Badge>
              <button
                onClick={() => onDelete(c.id, count > 0)}
                className={cn(
                  "p-1.5 rounded-lg",
                  count > 0
                    ? "text-muted-foreground/40"
                    : "text-muted-foreground hover:text-danger hover:bg-card"
                )}
                aria-label="حذف الفئة"
              >
                <Trash2 size={16} />
              </button>
            </div>
          );
        })}
      </div>

      <form
        onSubmit={add}
        className="flex gap-2 border-t border-border pt-4"
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="اسم الفئة الجديدة"
          className="flex-1"
        />
        <Button type="submit">
          <Plus size={18} />
        </Button>
      </form>
    </div>
  );
}
