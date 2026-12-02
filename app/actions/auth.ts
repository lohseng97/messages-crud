"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSession, destroySession } from "@/lib/session";
import { loginSchema, signupSchema } from "@/lib/validators";
import { rateLimit } from "@/lib/ratelimit";

export type AuthState = { error?: string; fieldErrors?: Record<string, string[]> } | undefined;

// Signup limits (in-memory, per process; see lib/ratelimit.ts).
const SIGNUP_WINDOW_MS = 60 * 60_000;
const SIGNUP_PER_IP = 5;
const SIGNUP_GLOBAL = 100;

async function clientIp() {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  // Constant fallback: requests without any client IP share one bucket.
  return forwarded || h.get("x-real-ip")?.trim() || "unknown";
}

export async function signup(_: AuthState, formData: FormData): Promise<AuthState> {
  if (!rateLimit(`signup:ip:${await clientIp()}`, SIGNUP_PER_IP, SIGNUP_WINDOW_MS))
    return { error: "Too many sign-up attempts. Try again later." };
  if (!rateLimit("signup:global", SIGNUP_GLOBAL, SIGNUP_WINDOW_MS))
    return { error: "Sign-ups are temporarily unavailable. Try again later." };

  const parsed = signupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  const { name, email, password } = parsed.data;

  // Optional gate: when ALLOWED_EMAIL_DOMAIN is set, only that exact domain may sign up.
  const allowedDomain = process.env.ALLOWED_EMAIL_DOMAIN?.trim().toLowerCase();
  if (allowedDomain && email.split("@")[1] !== allowedDomain)
    return { fieldErrors: { email: [`Sign-up is limited to @${allowedDomain} addresses`] } };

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
