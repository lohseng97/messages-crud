import Link from "next/link";
import { notFound } from "next/navigation";
import CommentForm from "@/components/CommentForm";
import CommentItem from "@/components/CommentItem";
import TaskForm from "@/components/TaskForm";
import { deleteTask, updateTask } from "@/app/actions/tasks";
import { db } from "@/lib/db";
import { canWrite, requireUser } from "@/lib/dal";

export default async function TaskPage({ params }: { params: Promise<{ id: string; taskId: string }> }) {
  const { id, taskId } = await params;
  const user = await requireUser();
  const t = await db.task.findFirst({
    where: { id: taskId, projectId: id },
    include: {
      project: { select: { name: true, ownerId: true, archivedAt: true } },
      createdBy: { select: { name: true } },
      comments: { orderBy: { createdAt: "asc" }, include: { author: { select: { name: true } } } },
    },
  });
  if (!t) notFound();
  const users = await db.user.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } });
  const writable = canWrite(user.role) && !t.project.archivedAt;
  const canDelete = writable && (t.createdById === user.id || t.project.ownerId === user.id || user.role === "admin");

  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 p-6">
      <Link href={`/projects/${id}`} className="text-sm text-[#0b84fe]">← {t.project.name}</Link>
      <div>
        <h1 className="text-2xl font-semibold">{t.title}</h1>
        <p className="text-sm text-neutral-500">Created by {t.createdBy.name} · {t.createdAt.toLocaleDateString()}</p>
      </div>

      {writable ? (
        <TaskForm
          action={updateTask.bind(null, taskId)}
          users={users}
          showStatus
          submitLabel="Save changes"
          initial={{ title: t.title, body: t.body, status: t.status, priority: t.priority, dueDate: t.dueDate ? t.dueDate.toISOString().slice(0, 10) : "", assigneeId: t.assigneeId ?? "" }}
        />
      ) : (
        <p className="whitespace-pre-wrap text-sm">{t.body || "No details."}</p>
      )}
      {canDelete && (
        <form action={deleteTask.bind(null, taskId)}><button className="rounded-full border border-red-300 px-4 py-2 text-sm text-red-600">Delete task</button></form>
      )}

      <section className="space-y-3 border-t border-black/10 pt-4 dark:border-white/10">
        <h2 className="font-semibold">Comments ({t.comments.length})</h2>
        <ul className="space-y-2">
          {t.comments.map((c) => (
            <CommentItem
              key={c.id}
              c={{ id: c.id, body: c.body, author: c.author.name, createdAt: c.createdAt.toISOString(), edited: !!c.editedAt }}
              canEdit={writable && c.authorId === user.id}
              canDelete={writable && (c.authorId === user.id || user.role === "admin")}
            />
          ))}
        </ul>
        {writable && <CommentForm taskId={taskId} />}
      </section>
    </main>
  );
}
