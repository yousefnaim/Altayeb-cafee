import { SignJWT, jwtVerify } from "jose";

const secret = () =>
  new TextEncoder().encode(
    process.env.JWT_SECRET || "dev-insecure-secret-change-me"
  );

/** اسم كوكي الجلسة */
export const AUTH_COOKIE = "altayeb_session";

/** توقيع توكن جلسة صالح 30 يوم */
export async function signSession(): Promise<string> {
  return new SignJWT({ role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret());
}

/** التحقق من صحة التوكن — يرجع true لو صالح */
export async function verifySession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    await jwtVerify(token, secret());
    return true;
  } catch {
    return false;
  }
}
