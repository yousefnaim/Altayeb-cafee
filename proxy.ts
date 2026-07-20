import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, verifySession } from "@/lib/auth";

export default async function proxy(req: NextRequest) {
  const token = req.cookies.get(AUTH_COOKIE)?.value;
  const isAuthed = await verifySession(token);
  const { pathname } = req.nextUrl;
  const isLogin = pathname === "/login";

  // غير مسجّل دخول ويحاول يفتح صفحة محمية → للّوجن
  if (!isAuthed && !isLogin) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // مسجّل دخول ويفتح اللوجن → للرئيسية
  if (isAuthed && isLogin) {
    const url = req.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // استثنِ ملفات PWA (sw/manifest/icons) عشان تنجح حتى بلا جلسة
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|icons/|.*\\.svg).*)",
  ],
};
