import { notFound } from "next/navigation";
import Board from "@/components/Board";
import ProjectForm from "@/components/ProjectForm";
import TaskForm from "@/components/TaskForm";
import { createTask } from "@/app/actions/tasks";
import { deleteProject, toggleArchive, updateProject } from "@/app/actions/projects";
import { db } from "@/lib/db";
import { canWrite, requireUser } from "@/lib/dal";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const p = await db.project.findUnique({ where: { id }, include: { owner: { select: { name: true } } } });
  if (!p) notFound();
  const [tasks, users] = await Promise.all([
    db.task.findMany({ where: { projectId: id }, orderBy: [{ position: "asc" }], include: { assignee: { select: { name: true } } } }),
    db.user.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const manage = canWrite(user.role) && (p.ownerId === user.id || user.role === "admin");
  const canEditTasks = canWrite(user.role) && !p.archivedAt;

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">{p.name} {p.archivedAt && <span className="text-sm text-on-surface-variant">(archived)</span>}</h1>
        <p className="text-sm text-on-surface-variant">Owner: {p.owner.name} · Created {p.createdAt.toLocaleDateString()}</p>
        {p.description && <p className="mt-2 whitespace-pre-wrap text-sm">{p.description}</p>}
      </div>

      {canEditTasks && (
        <details className="rounded-2xl border border-outline-variant p-4">
          <summary className="cursor-pointer text-sm font-medium">+ New task</summary>
          <div className="mt-3"><TaskForm action={createTask.bind(null, id)} users={users} submitLabel="Add task" resetOnSuccess /></div>
        </details>
      )}

      <Board
        projectId={id}
        canEdit={canEditTasks}
        tasks={tasks.map((t) => ({
          id: t.id, title: t.title, status: t.status, priority: t.priority,
          dueDate: t.dueDate ? t.dueDate.toISOString().slice(0, 10) : null,
          assignee: t.assignee?.name ?? null,
        }))}
      />

      {manage && (
        <details className="rounded-2xl border border-outline-variant p-4">
          <summary className="cursor-pointer text-sm font-medium">Project settings</summary>
          <div className="mt-4 max-w-xl space-y-6">
            <ProjectForm action={updateProject.bind(null, id)} initial={{ name: p.name, description: p.description }} submitLabel="Save changes" />
            <div className="flex gap-3 border-t border-outline-variant pt-4">
              <form action={toggleArchive.bind(null, id)}><button className="rounded-full border border-outline px-4 py-2 text-sm">{p.archivedAt ? "Restore" : "Archive"}</button></form>
              <form action={deleteProject.bind(null, id)}><button className="rounded-full border border-error px-4 py-2 text-sm text-error">Delete permanently</button></form>
            </div>
          </div>
        </details>
      )}
    </main>
  );
}
