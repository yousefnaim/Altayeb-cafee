import { NextResponse } from "next/server";

/**
 * نبضة اتصال خفيفة — بيستخدمها العميل للتحقق من وصول النت للسيرفر
 * (navigator.onLine ما بيميّز LAN بدون نت).
 *   • بلا مصادقة عشان تشتغل حتى لو الجلسة انتهت (فيه انفصال يظل مكتشف)
 *   • بلا لمس أي DB — سرعة قصوى
 *   • no-cache عشان الرد ما ينشرد من الـ Service Worker أو المتصفح
 */
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    { ok: true, at: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } }
  );
}
