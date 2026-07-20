import { isAuthed, unauthorized } from "@/lib/api-auth";
import { customerNameKey, normalizeCustomerName } from "@/lib/customer-name";
import { getSupabase } from "@/lib/supabase";
import { customerInput } from "@/lib/validation";
import { NextResponse } from "next/server";

// تعديل بيانات زبون (الاسم/التلفون) — لتصحيح اسم مكتوب غلط مثلاً
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthed())) return unauthorized();
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const parsed = customerInput.safeParse(body);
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

  const name = normalizeCustomerName(parsed.data.name);
  const nameKey = customerNameKey(name);

  // تعارض: زبون تاني بنفس الاسم — نرفض بدل ما ندمج
  const { data: clash } = await supabase
    .from("customers")
    .select("id")
    .eq("nameKey", nameKey)
    .neq("id", id)
    .maybeSingle();
  if (clash) {
    return NextResponse.json(
      { message: "في زبون تاني بنفس هالاسم" },
      { status: 409 }
    );
  }

  const { data: updated, error } = await supabase
    .from("customers")
    .update({ name, nameKey, phone: parsed.data.phone?.trim() || null })
    .eq("id", id)
    .select("id, name, phone, createdAt")
    .single();
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });

  // حدّث الاسم المخزّن بفواتيره (denormalized) عشان القوائم والإحصائيات تتبع الاسم الجديد
  const { error: syncErr } = await supabase
    .from("sales")
    .update({ customerName: name })
    .eq("customerId", id);
  if (syncErr)
    return NextResponse.json({ message: syncErr.message }, { status: 500 });

  return NextResponse.json(updated);
}

// حذف زبون — ممنوع لو عليه دين أو عنده رصيد (لازم يتسوّى الحساب أول).
// الفواتير القديمة بتضل بالسجل باسمه لكن بتنفصل عنه (بتصير بدون ربط).
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthed())) return unauthorized();
  const { id } = await params;
  const supabase = getSupabase();

  const { data: customer } = await supabase
    .from("customers")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (!customer) {
    return NextResponse.json({ message: "الزبون غير موجود" }, { status: 404 });
  }

  const [{ data: sales }, { data: deposits }] = await Promise.all([
    supabase
      .from("sales")
      .select("total, walletPaid, cashPaid, paymentStatus")
      .eq("customerId", id),
    supabase.from("deposits").select("amount").eq("customerId", id),
  ]);

  const salesRows = sales ?? [];
  const depositRows = deposits ?? [];

  const debt = salesRows.reduce(
    (s, x) =>
      s + (x.paymentStatus === "debt"
        ? x.total - (x.walletPaid ?? 0) - (x.cashPaid ?? 0)
        : 0),
    0
  );
  if (debt > 0.001) {
    return NextResponse.json(
      { message: "ما بتقدر تحذفه — عليه دين. سدّد الدين أول" },
      { status: 409 }
    );
  }

  const walletSpent = salesRows.reduce((s, x) => s + (x.walletPaid ?? 0), 0);
  const balance =
    depositRows.reduce((s, d) => s + d.amount, 0) - walletSpent;
  if (balance > 0.001) {
    return NextResponse.json(
      { message: "ما بتقدر تحذفه — عنده رصيد. فرّغ الرصيد أول" },
      { status: 409 }
    );
  }

  // افصل الفواتير عن الزبون (بتضل بالسجل باسمها) واحذف شحناته ثم الزبون
  const { error: detachErr } = await supabase
    .from("sales")
    .update({ customerId: null })
    .eq("customerId", id);
  if (detachErr)
    return NextResponse.json({ message: detachErr.message }, { status: 500 });

  await supabase.from("deposits").delete().eq("customerId", id);
  const { error: delErr } = await supabase
    .from("customers")
    .delete()
    .eq("id", id);
  if (delErr)
    return NextResponse.json({ message: delErr.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
