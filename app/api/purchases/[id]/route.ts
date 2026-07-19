import { isAuthed, unauthorized } from "@/lib/api-auth";
import { getSupabase } from "@/lib/supabase";
import { purchaseUpdate } from "@/lib/validation";
import { NextResponse } from "next/server";

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthed())) return unauthorized();
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const parsed = purchaseUpdate.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "بيانات غير صحيحة" },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const supabase = getSupabase();

  const update: Record<string, unknown> = {
    quantity: data.quantity,
    unit: data.unit,
  };

  // التكلفة الإجمالية اتحسبت من سعر الوحدة × الكمية؛ لو ما في تكلفة نفرّغها
  if (data.unitCost !== undefined) {
    update.unitCost = data.unitCost;
    update.totalCost = +(data.unitCost * data.quantity).toFixed(2);
  } else {
    update.unitCost = null;
    update.totalCost = null;
  }

  update.note = data.note?.trim() || null;

  const { data: purchase, error } = await supabase
    .from("purchases")
    .update(update)
    .eq("id", id)
    .select()
    .maybeSingle();
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  if (!purchase) {
    return NextResponse.json({ message: "التسجيل غير موجود" }, { status: 404 });
  }
  return NextResponse.json(purchase);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthed())) return unauthorized();
  const { id } = await params;
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("purchases")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  if (!data) {
    return NextResponse.json({ message: "التسجيل غير موجود" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
