import { isAuthed, unauthorized } from "@/lib/api-auth";
import { parsePurchasesFilters } from "@/lib/sales-filters";
import { getSupabase } from "@/lib/supabase";
import { purchaseInput } from "@/lib/validation";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  if (!(await isAuthed())) return unauthorized();
  const supabase = getSupabase();
  const { searchParams } = new URL(req.url);
  const f = parsePurchasesFilters(searchParams);

  let query = supabase.from("purchases").select("*");
  if (f.start) query = query.gte("createdAt", f.start);
  if (f.end) query = query.lte("createdAt", f.end);

  const { data, error } = await query.order("createdAt", { ascending: false });
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(req: Request) {
  if (!(await isAuthed())) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const parsed = purchaseInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "بيانات غير صحيحة" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const supabase = getSupabase();

  const totalCost =
    data.unitCost !== undefined
      ? +(data.unitCost * data.quantity).toFixed(2)
      : null;

  if (data.kind === "product") {
    const { data: product } = await supabase
      .from("products")
      .select("id, name")
      .eq("id", data.productId)
      .maybeSingle();
    if (!product) {
      return NextResponse.json({ message: "المنتج غير موجود" }, { status: 400 });
    }

    const { data: purchase, error } = await supabase
      .from("purchases")
      .insert({
        kind: "product",
        productId: product.id,
        materialId: null,
        itemName: product.name,
        quantity: data.quantity,
        unit: data.unit,
        unitCost: data.unitCost ?? null,
        totalCost,
        note: data.note?.trim() || null,
      })
      .select()
      .single();
    if (error)
      return NextResponse.json({ message: error.message }, { status: 500 });
    return NextResponse.json(purchase, { status: 201 });
  }

  const { data: material } = await supabase
    .from("materials")
    .select("id, name")
    .eq("id", data.materialId)
    .maybeSingle();
  if (!material) {
    return NextResponse.json({ message: "المادة غير موجودة" }, { status: 400 });
  }

  const { data: purchase, error } = await supabase
    .from("purchases")
    .insert({
      kind: "material",
      materialId: material.id,
      productId: null,
      itemName: material.name,
      quantity: data.quantity,
      unit: data.unit,
      unitCost: data.unitCost ?? null,
      totalCost,
      note: data.note?.trim() || null,
    })
    .select()
    .single();
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(purchase, { status: 201 });
}
