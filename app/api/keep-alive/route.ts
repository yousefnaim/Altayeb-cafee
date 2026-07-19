import { getSupabase } from "@/lib/supabase";
import { NextResponse } from "next/server";

/**
 * نقطة "إبقاء حيّ" (keep-alive) — بتضرب أخف استعلام ممكن على سوبابيز
 * عشان القاعدة تفضل نشطة وما يوقف المشروع المجاني (بيوقف بعد 7 أيام خمول).
 *
 * بتنضرب تلقائياً من Vercel Cron (شوف vercel.json).
 * محميّة بـ CRON_SECRET: لو المتغيّر معرّف، لازم يجي هيدر
 *   Authorization: Bearer <CRON_SECRET>
 * (Vercel Cron بيبعته تلقائياً لمّا يكون المتغيّر موجود).
 * لو المتغيّر مش معرّف (زي التطوير المحلي) بتشتغل بدون حماية.
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.get("authorization");
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ message: "غير مصرّح" }, { status: 401 });
    }
  }

  const supabase = getSupabase();
  // head:true = ما بيجيب أي صفوف، بس بيتأكد إن القاعدة استقبلت طلب (أخف نبضة)
  const { error } = await supabase
    .from("categories")
    .select("id", { count: "exact", head: true });

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, at: new Date().toISOString() });
}
