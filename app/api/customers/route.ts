import { isAuthed, unauthorized } from "@/lib/api-auth";
import { customerNameKey, normalizeCustomerName } from "@/lib/customer-name";
import { getSupabase } from "@/lib/supabase";
import { customerInput } from "@/lib/validation";
import { NextResponse } from "next/server";

export async function GET() {
  if (!(await isAuthed())) return unauthorized();
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("customers")
    .select("id, name, phone, createdAt")
    .order("createdAt", { ascending: true });
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(req: Request) {
  if (!(await isAuthed())) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const parsed = customerInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "بيانات غير صحيحة" },
      { status: 400 }
    );
  }
  const supabase = getSupabase();

  const name = normalizeCustomerName(parsed.data.name);
  const nameKey = customerNameKey(name);

  // لو الزبون موجود مسبقاً بنفس المفتاح — رجّعه بدل ما ننشئ مكرّر
  const { data: existing } = await supabase
    .from("customers")
    .select("id, name, phone, createdAt")
    .eq("nameKey", nameKey)
    .maybeSingle();
  if (existing) {
    return NextResponse.json(existing, { status: 200 });
  }

  const { data, error } = await supabase
    .from("customers")
    .insert({ name, nameKey, phone: parsed.data.phone ?? null })
    .select("id, name, phone, createdAt")
    .single();
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}
