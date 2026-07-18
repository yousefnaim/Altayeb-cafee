import { isAuthed, unauthorized } from "@/lib/api-auth";
import { parseProductFilters } from "@/lib/product-filters";
import { getSupabase } from "@/lib/supabase";
import { escapeLike } from "@/lib/utils";
import { productInput } from "@/lib/validation";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  if (!(await isAuthed())) return unauthorized();
  const supabase = getSupabase();
  const { searchParams } = new URL(req.url);
  const f = parseProductFilters(searchParams);

  let query = supabase.from("products").select("*");
  if (f.q) query = query.ilike("name", `%${escapeLike(f.q)}%`);
  if (f.categoryId) query = query.eq("categoryId", f.categoryId);
  if (f.isActive !== undefined) query = query.eq("isActive", f.isActive);

  const { data, error } = await query.order("createdAt", { ascending: true });
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(req: Request) {
  if (!(await isAuthed())) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const parsed = productInput.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "بيانات غير صحيحة" },
      { status: 400 }
    );
  }
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("products")
    .insert(parsed.data)
    .select()
    .single();
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}
