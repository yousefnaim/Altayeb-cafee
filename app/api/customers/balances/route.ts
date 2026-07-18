import { isAuthed, unauthorized } from "@/lib/api-auth";
import { getSupabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

/**
 * أرصدة الزبائن الحالية = مجموع الشحنات − مجموع المسحوب (walletPaid) من فواتيرهم.
 * بيرجّع بس الزبائن اللي رصيدهم > ٠. يُحسب في الـ view (customer_balances).
 */
export async function GET() {
  if (!(await isAuthed())) return unauthorized();
  const supabase = getSupabase();

  const { data, error } = await supabase
    .from("customer_balances")
    .select("customerId, balance")
    .gt("balance", 0.001);
  if (error) return NextResponse.json({ message: error.message }, { status: 500 });

  const balances = (data ?? [])
    .map((b) => ({
      customerId: b.customerId as string,
      balance: +Number(b.balance).toFixed(2),
    }))
    .filter((b) => b.balance > 0.001);

  return NextResponse.json(balances);
}
