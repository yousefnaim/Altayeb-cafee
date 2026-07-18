import { NextResponse } from "next/server";
import { AUTH_COOKIE, signSession } from "@/lib/auth";

export async function POST(req: Request) {
  const { password } = await req.json().catch(() => ({ password: "" }));
  const expected = process.env.APP_PASSWORD || "cafe123";

  if (!password || password !== expected) {
    return NextResponse.json(
      { ok: false, message: "كلمة السر غير صحيحة" },
      { status: 401 }
    );
  }

  const token = await signSession();
  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 يوم
  });
  return res;
}
