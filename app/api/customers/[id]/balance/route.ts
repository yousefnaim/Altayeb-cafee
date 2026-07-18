import { isAuthed, unauthorized } from "@/lib/api-auth";
import { getSupabase } from "@/lib/supabase";
import { balanceSetInput } from "@/lib/validation";
import { NextResponse } from "next/server";

// تعديل رصيد زبون لقيمة محددة (تصحيح يدوي) — بينسجّل الفرق كتسوية.
// مش «شحن»: ما بيسدّد دين تلقائياً، بس بيضبط الرصيد على الرقم المطلوب.
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthed())) return unauthorized();
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const parsed = balanceSetInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "بيانات غير صحيحة" },
      { status: 400 }
    );
  }

  const supabase = getSupabase();

  const { data: customer } = await supabase
    .from("customers")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (!customer) {
    return NextResponse.json({ message: "الزبون غير موجود" }, { status: 404 });
  }

  const target = +parsed.data.balance.toFixed(2);

  // الرصيد الحالي من الـ view (مجموع الشحنات − مجموع المسحوب)
  const { data: bal } = await supabase
    .from("customer_balances")
    .select("balance")
    .eq("customerId", id)
    .maybeSingle();
  const current = +Number(bal?.balance ?? 0).toFixed(2);
  const delta = +(target - current).toFixed(2);

  // ما في تغيير فعلي
  if (Math.abs(delta) >= 0.01) {
    const { error } = await supabase.from("deposits").insert({
      customerId: id,
      amount: delta,
      note: "تعديل رصيد يدوي",
    });
    if (error)
      return NextResponse.json({ message: error.message }, { status: 500 });
  }

  return NextResponse.json({ newBalance: target });
}
