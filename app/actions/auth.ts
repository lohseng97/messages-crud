"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSession, destroySession } from "@/lib/session";
import { loginSchema, signupSchema } from "@/lib/validators";
import { rateLimit } from "@/lib/ratelimit";
import {
  isEmailInDomain,
  normalizeAllowedDomain,
  resolveClientIp,
  signupLimits,
  trustProxy,
  trustProxyHops,
} from "@/lib/signup-guard";

export type AuthState = { error?: string; fieldErrors?: Record<string, string[]> } | undefined;

export async function signup(_: AuthState, formData: FormData): Promise<AuthState> {
  const env = process.env;
  const limits = signupLimits(env); // in-memory, per process; see lib/ratelimit.ts
  const h = await headers();
  // Without TRUST_PROXY, forwarding headers are ignored and no per-IP limit applies.
  const ip = resolveClientIp((name) => h.get(name), trustProxy(env), trustProxyHops(env));
  if (ip && !rateLimit(`signup:ip:${ip}`, limits.perIp, limits.windowMs))
    return { error: "Too many sign-up attempts. Try again later." };

  const parsed = signupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  const { name, email, password } = parsed.data;

  // Optional gate: when ALLOWED_EMAIL_DOMAIN is set, only that exact domain may sign up.
  // This is not access control: anyone can type an address at that domain.
  const allowedDomain = normalizeAllowedDomain(env.ALLOWED_EMAIL_DOMAIN);
  if (allowedDomain && !isEmailInDomain(email, allowedDomain))
    return { fieldErrors: { email: [`Sign-up is limited to @${allowedDomain} addresses`] } };

  if (!rateLimit(`signup:email:${email}`, limits.perEmail, limits.windowMs))
    return { error: "Too many sign-up attempts for this email. Try again later." };
  // The global cap counts only validated requests, so junk input cannot use it up.
  if (!rateLimit("signup:global", limits.global, limits.windowMs))
    return { error: "Sign-ups are temporarily unavailable. Try again later." };

  // Public signups are always viewers. Admins come from `npm run user:create-admin`.
  let user;
  try {
    user = await db.user.create({
      data: { name, email, passwordHash: await bcrypt.hash(password, 12), role: "viewer" },
    });
  } catch (e) {
    // The unique index on email decides duplicates, so there is no check-then-insert race.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return { error: "Email already registered" };
    throw e;
  }
  await createSession(user.id);
  redirect("/projects");
}

// Real hash so unknown emails cost the same time as wrong passwords.
const DUMMY = bcrypt.hashSync("dummy-password", 12);

export async function login(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid email or password" };
  const { email, password } = parsed.data;

  if (!rateLimit(`login:${email}`, 8, 15 * 60_000)) return { error: "Too many attempts. Try again later." };

  const user = await db.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY);
  if (!user || !ok) return { error: "Invalid email or password" };

  await createSession(user.id);
  redirect("/projects");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
