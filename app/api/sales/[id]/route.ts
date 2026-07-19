import { isAuthed, unauthorized } from "@/lib/api-auth";
import { normalizeCustomerName } from "@/lib/customer-name";
import { resolveCustomer } from "@/lib/resolve-customer";
import { getSupabase } from "@/lib/supabase";
import type { SaleItem } from "@/lib/types";
import { saleInput } from "@/lib/validation";
import { NextResponse } from "next/server";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthed())) return unauthorized();
  const { id } = await params;
  const supabase = getSupabase();
  const { data: sale, error } = await supabase
    .from("sales")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  if (!sale) {
    return NextResponse.json({ message: "الفاتورة غير موجودة" }, { status: 404 });
  }
  return NextResponse.json(sale);
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthed())) return unauthorized();
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const parsed = saleInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "بيانات غير صحيحة" },
      { status: 400 }
    );
  }
  const { items, paymentStatus, paymentMethod, customerName, note } =
    parsed.data;

  if (paymentStatus === "debt" && !customerName?.trim()) {
    return NextResponse.json({ message: "لازم اسم الزبون للدين" }, { status: 400 });
  }

  const supabase = getSupabase();

  const { data: existing } = await supabase
    .from("sales")
    .select("walletPaid, paidAt")
    .eq("id", id)
    .maybeSingle();
  if (!existing) {
    return NextResponse.json({ message: "الفاتورة غير موجودة" }, { status: 404 });
  }

  const ids = items.map((i) => i.productId);
  const { data: products, error: prodErr } = await supabase
    .from("products")
    .select("id, name, price")
    .in("id", ids);
  if (prodErr)
    return NextResponse.json({ message: prodErr.message }, { status: 500 });
  const productMap = new Map((products ?? []).map((p) => [p.id as string, p]));

  const saleItems: SaleItem[] = [];
  for (const item of items) {
    const product = productMap.get(item.productId);
    if (!product) {
      return NextResponse.json(
        { message: "منتج غير موجود في الطلب" },
        { status: 400 }
      );
    }
    const subtotal = +(product.price * item.quantity).toFixed(2);
    saleItems.push({
      productId: product.id as string,
      name: product.name as string,
      price: product.price as number,
      quantity: item.quantity,
      subtotal,
    });
  }
  const total = +saleItems.reduce((s, i) => s + i.subtotal, 0).toFixed(2);

  // الزبون — يُربط لأي بيع فيه اسم (مدفوع أو دين)، ويُنشأ لو جديد
  const trimmedName = normalizeCustomerName(customerName ?? "") || undefined;
  const customerId = await resolveCustomer(trimmedName);

  // حافظ على السحب من الرصيد لكن قصّه على الإجمالي الجديد (ما ينزل تحت صفر)
  const walletPaid = +Math.min(existing.walletPaid ?? 0, total).toFixed(2);
  const remainder = +(total - walletPaid).toFixed(2);
  const finalStatus = remainder <= 0 ? "paid" : paymentStatus;
  // طريقة الدفع تنطبق فقط لو في تحصيل نقدي فعلي الآن (باقي مدفوع > ٠)
  const cashPaidNow = finalStatus === "paid" && remainder > 0;
  const finalMethod = cashPaidNow ? paymentMethod ?? "cash" : null;

  const { data: sale, error } = await supabase
    .from("sales")
    .update({
      items: saleItems,
      total,
      walletPaid,
      paymentStatus: finalStatus,
      paymentMethod: finalMethod,
      customerName: trimmedName ?? null,
      note: note?.trim() || null,
      customerId: customerId ?? null,
      paidAt:
        finalStatus === "paid"
          ? existing.paidAt ?? new Date().toISOString()
          : null,
    })
    .eq("id", id)
    .select()
    .single();
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(sale);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthed())) return unauthorized();
  const { id } = await params;
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("sales")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  if (!data) {
    return NextResponse.json({ message: "الفاتورة غير موجودة" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
