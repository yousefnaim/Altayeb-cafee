import { isAuthed, unauthorized } from "@/lib/api-auth";
import { getSupabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthed())) return unauthorized();
  const { id } = await params;
  const supabase = getSupabase();

  const { count, error: countErr } = await supabase
    .from("products")
    .select("id", { count: "exact", head: true })
    .eq("categoryId", id);
  if (countErr)
    return NextResponse.json({ message: countErr.message }, { status: 500 });
  if ((count ?? 0) > 0) {
    return NextResponse.json(
      { message: "ما بتقدر تحذف فئة فيها منتجات" },
      { status: 400 }
    );
  }

  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
