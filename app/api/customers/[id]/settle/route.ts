import { isAuthed, unauthorized } from "@/lib/api-auth";
import { getSupabase } from "@/lib/supabase";
import { settleInput } from "@/lib/validation";
import { NextResponse } from "next/server";

// تسديد كامل ديون زبون — تحويل كل فواتير الدين لـ "مدفوع" بوسيلة دفع محددة
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthed())) return unauthorized();
  const { id } = await params;

  const body = await req.json().catch(() => ({}));
  const parsed = settleInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "طريقة الدفع مطلوبة" },
      { status: 400 }
    );
  }
  const { paymentMethod } = parsed.data;

  const supabase = getSupabase();

  const { data, error } = await supabase
    .from("sales")
    .update({
      paymentStatus: "paid",
      paymentMethod,
      paidAt: new Date().toISOString(),
    })
    .eq("customerId", id)
    .eq("paymentStatus", "debt")
    .select("id");
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });

  return NextResponse.json({ ok: true, modified: data?.length ?? 0 });
}
