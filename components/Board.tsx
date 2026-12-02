"use client";

import Link from "next/link";
import { startTransition, useOptimistic, useState } from "react";
import { moveTask } from "@/app/actions/tasks";
import { COLUMNS, PRIORITY_STYLE, fmtDue, type TaskCardDTO } from "@/lib/tasks-ui";

export default function Board({ projectId, tasks, canEdit }: { projectId: string; tasks: TaskCardDTO[]; canEdit: boolean }) {
  const [optimistic, setOptimistic] = useOptimistic(tasks, (cur, m: { id: string; status: string }) =>
    cur.map((t) => (t.id === m.id ? { ...t, status: m.status } : t))
  );
  const [over, setOver] = useState<string | null>(null);

  function move(id: string, status: string) {
    if (optimistic.find((t) => t.id === id)?.status === status) return;
    startTransition(async () => {
      setOptimistic({ id, status });
      await moveTask(id, status);
    });
  }

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {COLUMNS.map((col) => {
        const items = optimistic.filter((t) => t.status === col.key);
        return (
          <section
            key={col.key}
            aria-label={col.label}
            onDragOver={(e) => { if (canEdit) { e.preventDefault(); setOver(col.key); } }}
            onDragLeave={() => setOver((o) => (o === col.key ? null : o))}
            onDrop={(e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData("text/plain"); if (canEdit && id) move(id, col.key); }}
            className={`min-h-40 rounded-2xl p-3 transition-colors ${over === col.key ? "bg-[#0b84fe]/10" : "bg-black/[.04] dark:bg-white/[.05]"}`}
          >
            <h3 className="mb-3 flex justify-between text-sm font-semibold">{col.label}<span className="text-neutral-500">{items.length}</span></h3>
            <ul className="space-y-2">
              {items.map((t) => (
                <li
                  key={t.id}
                  draggable={canEdit}
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
                  className={`rounded-xl border border-black/10 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-neutral-900 ${canEdit ? "cursor-grab active:cursor-grabbing" : ""}`}
                >
                  <Link href={`/projects/${projectId}/tasks/${t.id}`} draggable={false} className="block text-sm font-medium hover:text-[#0b84fe]">{t.title}</Link>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className={`rounded-full px-2 py-0.5 ${PRIORITY_STYLE[t.priority]}`}>{t.priority}</span>
                    {t.dueDate && <span className="text-neutral-500">Due {fmtDue(t.dueDate)}</span>}
                    {t.assignee && <span className="ml-auto text-neutral-500">{t.assignee}</span>}
                  </div>
                  {canEdit && (
                    // Keyboard / touch alternative to dragging
                    <select aria-label={`Move ${t.title}`} value={t.status} onChange={(e) => move(t.id, e.target.value)} className="mt-2 w-full rounded-md border border-black/10 bg-transparent px-1 py-0.5 text-xs dark:border-white/15">
                      {COLUMNS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                    </select>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
