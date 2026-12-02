"use client";

import { useActionState, useEffect, useRef } from "react";
import type { FormState } from "@/app/actions/tasks";

type Props = {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  users: { id: string; name: string }[];
  initial?: { title: string; body: string; status: string; priority: string; dueDate: string; assigneeId: string };
  submitLabel: string;
  showStatus?: boolean;
  resetOnSuccess?: boolean;
};

const input = "w-full rounded-lg border border-black/15 bg-transparent px-3 py-2 text-sm dark:border-white/20";

export default function TaskForm({ action, users, initial, submitLabel, showStatus, resetOnSuccess }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  const fe = state?.fieldErrors ?? {};

  return (
    <form ref={ref} action={formAction} className="space-y-3">
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      <div>
        <input name="title" defaultValue={initial?.title} placeholder="Task title" required maxLength={140} className={input} />
        {fe.title?.map((e) => <span key={e} className="text-xs text-red-600">{e}</span>)}
      </div>
      <textarea name="body" defaultValue={initial?.body} placeholder="Details (optional)" rows={initial ? 5 : 2} className={input} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {showStatus && (
          <label className="text-xs">Status
            <select name="status" defaultValue={initial?.status ?? "todo"} className={input}>
              <option value="todo">To do</option><option value="doing">In progress</option><option value="done">Done</option>
            </select>
          </label>
        )}
        <label className="text-xs">Priority
          <select name="priority" defaultValue={initial?.priority ?? "medium"} className={input}>
            <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
          </select>
        </label>
        <label className="text-xs">Due
          <input type="date" name="dueDate" defaultValue={initial?.dueDate} className={input} />
        </label>
        <label className="text-xs">Assignee
          <select name="assigneeId" defaultValue={initial?.assigneeId ?? ""} className={input}>
            <option value="">Unassigned</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </label>
      </div>
      <div className="flex items-center gap-3">
        <button disabled={pending} className="rounded-full bg-[#0b84fe] px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{pending ? "Saving…" : submitLabel}</button>
        {state?.ok && !resetOnSuccess && <span className="text-sm text-green-600">Saved</span>}
      </div>
    </form>
  );
}
