"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { canWrite, requireUser } from "@/lib/dal";
import { STATUSES, commentSchema, taskSchema } from "@/lib/validators";

export type FormState = { error?: string; fieldErrors?: Record<string, string[]>; ok?: boolean } | undefined;

async function writer() {
  const user = await requireUser();
  if (!canWrite(user.role)) throw new Error("Forbidden");
  return user;
}

async function loadTask(id: string) {
  const t = await db.task.findUnique({ where: { id }, include: { project: { select: { archivedAt: true, ownerId: true } } } });
  if (!t) throw new Error("Not found");
  if (t.project.archivedAt) throw new Error("Project is archived");
  return t;
}

async function validAssignee(id: string | null) {
  if (!id) return null;
  return (await db.user.findUnique({ where: { id }, select: { id: true } }))?.id ?? null;
}

export async function createTask(projectId: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await writer();
  const project = await db.project.findUnique({ where: { id: projectId } });
  if (!project || project.archivedAt) return { error: "Project not found or archived" };
  const parsed = taskSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  const { status: _s, assigneeId, ...data } = parsed.data;
  void _s;
  const last = await db.task.aggregate({ where: { projectId, status: "todo" }, _max: { position: true } });
  await db.task.create({
    data: { ...data, projectId, createdById: user.id, assigneeId: await validAssignee(assigneeId), position: (last._max.position ?? 0) + 1 },
  });
  revalidatePath(`/projects/${projectId}`);
  return { ok: true };
}

export async function updateTask(taskId: string, _: FormState, fd: FormData): Promise<FormState> {
  await writer();
  const t = await loadTask(taskId);
  const parsed = taskSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  const { assigneeId, status, ...data } = parsed.data;
  await db.task.update({
    where: { id: taskId },
    data: { ...data, ...(status && status !== t.status ? { status } : {}), assigneeId: await validAssignee(assigneeId) },
  });
  revalidatePath(`/projects/${t.projectId}`);
  revalidatePath(`/projects/${t.projectId}/tasks/${taskId}`);
  return { ok: true };
}

export async function moveTask(taskId: string, status: string) {
  await writer();
  if (!(STATUSES as readonly string[]).includes(status)) throw new Error("Bad status");
  const t = await loadTask(taskId);
  if (t.status === status) return;
  const last = await db.task.aggregate({ where: { projectId: t.projectId, status }, _max: { position: true } });
  await db.task.update({ where: { id: taskId }, data: { status, position: (last._max.position ?? 0) + 1 } });
  revalidatePath(`/projects/${t.projectId}`);
}

export async function deleteTask(taskId: string) {
  const user = await writer();
  const t = await loadTask(taskId);
  // Creator, project owner, or admin only
  if (t.createdById !== user.id && t.project.ownerId !== user.id && user.role !== "admin") throw new Error("Forbidden");
  await db.task.delete({ where: { id: taskId } });
  revalidatePath(`/projects/${t.projectId}`);
  redirect(`/projects/${t.projectId}`);
}

export async function addComment(taskId: string, _: FormState, fd: FormData): Promise<FormState> {
  const user = await writer();
  const t = await loadTask(taskId);
  const parsed = commentSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  await db.comment.create({ data: { taskId, authorId: user.id, body: parsed.data.body } });
  revalidatePath(`/projects/${t.projectId}/tasks/${taskId}`);
  return { ok: true };
}

async function ownComment(id: string) {
  const user = await writer();
  const c = await db.comment.findUnique({ where: { id }, include: { task: { select: { projectId: true, id: true } } } });
  if (!c) throw new Error("Not found");
  return { user, c };
}

export async function editComment(commentId: string, _: FormState, fd: FormData): Promise<FormState> {
  const { user, c } = await ownComment(commentId);
  if (c.authorId !== user.id) throw new Error("Forbidden"); // only authors edit
  const parsed = commentSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  await db.comment.update({ where: { id: commentId }, data: { body: parsed.data.body, editedAt: new Date() } });
  revalidatePath(`/projects/${c.task.projectId}/tasks/${c.task.id}`);
  return { ok: true };
}

export async function deleteComment(commentId: string) {
  const { user, c } = await ownComment(commentId);
  if (c.authorId !== user.id && user.role !== "admin") throw new Error("Forbidden"); // author or admin
  await db.comment.delete({ where: { id: commentId } });
  revalidatePath(`/projects/${c.task.projectId}/tasks/${c.task.id}`);
}
