import { isAuthed, unauthorized } from "@/lib/api-auth";
import { getSupabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

// تسديد كامل ديون زبون — تحويل كل فواتير الدين لـ "مدفوع"
export async function PATCH(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthed())) return unauthorized();
  const { id } = await params;
  const supabase = getSupabase();

  const { data, error } = await supabase
    .from("sales")
    .update({ paymentStatus: "paid", paidAt: new Date().toISOString() })
    .eq("customerId", id)
    .eq("paymentStatus", "debt")
    .select("id");
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });

  return NextResponse.json({ ok: true, modified: data?.length ?? 0 });
}
