"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSession, destroySession } from "@/lib/session";
import { loginSchema, signupSchema } from "@/lib/validators";
import { rateLimit } from "@/lib/ratelimit";

export type AuthState = { error?: string; fieldErrors?: Record<string, string[]> } | undefined;

export async function signup(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = signupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  const { name, email, password } = parsed.data;

  if (await db.user.findUnique({ where: { email } })) return { error: "Email already registered" };

  // First user ever becomes admin; everyone else starts as member.
  const first = (await db.user.count()) === 0;
  const user = await db.user.create({
    data: { name, email, passwordHash: await bcrypt.hash(password, 12), role: first ? "admin" : "member" },
  });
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
