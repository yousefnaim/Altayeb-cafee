import { isAuthed, unauthorized } from "@/lib/api-auth";
import { getSupabase } from "@/lib/supabase";
import { categoryInput } from "@/lib/validation";
import { NextResponse } from "next/server";

export async function GET() {
  if (!(await isAuthed())) return unauthorized();
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("createdAt", { ascending: true });
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(req: Request) {
  if (!(await isAuthed())) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const parsed = categoryInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "بيانات غير صحيحة" },
      { status: 400 }
    );
  }
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("categories")
    .insert(parsed.data)
    .select()
    .single();
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}
