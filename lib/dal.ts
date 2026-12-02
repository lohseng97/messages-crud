import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "./db";
import { readSession } from "./session";

export type Role = "admin" | "member" | "viewer";

/** Current user or null. Re-checked against the DB so deleted users lose access immediately. */
export const getUser = cache(async () => {
  const id = await readSession();
  if (!id) return null;
  return db.user.findUnique({
    where: { id },
    select: { id: true, email: true, name: true, role: true },
  });
});

export async function requireUser() {
  const u = await getUser();
  if (!u) redirect("/login");
  return u;
}

/** Viewers are read-only everywhere except they may still message. */
export function canWrite(role: string) {
  return role === "admin" || role === "member";
}
