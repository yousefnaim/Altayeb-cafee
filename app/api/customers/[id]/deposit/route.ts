import { isAuthed, unauthorized } from "@/lib/api-auth";
import { getSupabase } from "@/lib/supabase";
import { depositInput } from "@/lib/validation";
import { NextResponse } from "next/server";

// شحن رصيد لزبون. لما يكون عليه دين، الرصيد بيسدّد الدين المتبقّي تلقائياً
// (الأقدم أولاً) والباقي بيصير رصيد. كله داخل دالة SQL ذرّية (معاملة واحدة).
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthed())) return unauthorized();
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const parsed = depositInput.safeParse(body);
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

  const amount = +parsed.data.amount.toFixed(2);

  const { data, error } = await supabase.rpc("add_deposit_and_settle", {
    p_customer_id: id,
    p_amount: amount,
    p_note: parsed.data.note?.trim() || null,
  });
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });

  return NextResponse.json(data, { status: 201 });
}
