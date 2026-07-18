import { isAuthed, unauthorized } from "@/lib/api-auth";
import { getSupabase } from "@/lib/supabase";
import { materialInput } from "@/lib/validation";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  if (!(await isAuthed())) return unauthorized();
  const supabase = getSupabase();
  const { searchParams } = new URL(req.url);

  let query = supabase.from("materials").select("*");
  const isActive = searchParams.get("isActive");
  if (isActive === "true") query = query.eq("isActive", true);
  else if (isActive === "false") query = query.eq("isActive", false);

  const { data, error } = await query.order("createdAt", { ascending: true });
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(req: Request) {
  if (!(await isAuthed())) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const parsed = materialInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "بيانات غير صحيحة" },
      { status: 400 }
    );
  }
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("materials")
    .insert(parsed.data)
    .select()
    .single();
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}
