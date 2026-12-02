import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { assertSessionSecret } from "./session-secret";

const COOKIE = "session";
const TTL_DAYS = 7;

function key() {
  return new TextEncoder().encode(assertSessionSecret(process.env.SESSION_SECRET));
}

export async function createSession(userId: string) {
  const expires = new Date(Date.now() + TTL_DAYS * 864e5);
  const token = await new SignJWT({ userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expires)
    .sign(key());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

export async function readSession(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  // Resolve the key outside the try so a misconfigured SESSION_SECRET throws instead of
  // looking like a logged-out visitor.
  const secret = key();
  try {
    const { payload } = await jwtVerify(token, secret, { algorithms: ["HS256"] });
    return typeof payload.userId === "string" ? payload.userId : null;
  } catch {
    return null;
  }
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}
