"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { canWrite, requireUser } from "@/lib/dal";
import { projectSchema } from "@/lib/validators";

export type ProjectState = { error?: string; fieldErrors?: Record<string, string[]> } | undefined;

async function ownedProject(id: string) {
  const user = await requireUser();
  const project = await db.project.findUnique({ where: { id } });
  if (!project) redirect("/projects");
  // Only the owner or an admin may modify; viewers never write.
  if (!canWrite(user.role) || (project.ownerId !== user.id && user.role !== "admin")) {
    throw new Error("Forbidden");
  }
  return project;
}

export async function createProject(_: ProjectState, fd: FormData): Promise<ProjectState> {
  const user = await requireUser();
  if (!canWrite(user.role)) return { error: "Your role is read-only" };
  const parsed = projectSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  const p = await db.project.create({ data: { ...parsed.data, ownerId: user.id } });
  revalidatePath("/projects");
  redirect(`/projects/${p.id}`);
}

export async function updateProject(id: string, _: ProjectState, fd: FormData): Promise<ProjectState> {
  await ownedProject(id);
  const parsed = projectSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  await db.project.update({ where: { id }, data: parsed.data });
  revalidatePath("/projects");
  revalidatePath(`/projects/${id}`);
  return undefined;
}

export async function toggleArchive(id: string) {
  const p = await ownedProject(id);
  await db.project.update({ where: { id }, data: { archivedAt: p.archivedAt ? null : new Date() } });
  revalidatePath("/projects");
  revalidatePath(`/projects/${id}`);
}

export async function deleteProject(id: string) {
  await ownedProject(id);
  await db.project.delete({ where: { id } });
  revalidatePath("/projects");
  redirect("/projects");
}
