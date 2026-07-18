import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { AUTH_COOKIE, verifySession } from "./auth";

/** يتحقق من جلسة الدخول داخل route handler */
export async function isAuthed(): Promise<boolean> {
  const store = await cookies();
  return verifySession(store.get(AUTH_COOKIE)?.value);
}

/** رد "غير مصرّح" جاهز */
export function unauthorized() {
  return NextResponse.json({ message: "غير مصرّح" }, { status: 401 });
}
