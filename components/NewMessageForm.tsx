"use client";

import { useActionState, useState } from "react";
import { startConversation } from "@/app/actions/conversations";

type U = { id: string; name: string; email: string };

export default function NewMessageForm({ users }: { users: U[] }) {
  const [state, action, pending] = useActionState(startConversation, undefined);
  const [picked, setPicked] = useState<string[]>([]);
  const kind = picked.length > 1 ? "GROUP" : "DIRECT";
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="kind" value={kind} />
      <p className="text-sm text-on-surface-variant">
        Pick one person for a direct message, or several for a group.
      </p>
      {kind === "GROUP" && (
        <input name="name" placeholder="Group name (optional)" maxLength={60} className="w-full rounded-lg border border-outline bg-transparent px-3 py-2" />
      )}
      <ul className="divide-y divide-outline-variant rounded-2xl border border-outline-variant">
        {users.length === 0 && <li className="p-4 text-on-surface-variant">No other users yet.</li>}
        {users.map((u) => (
          <li key={u.id}>
            <label className="flex cursor-pointer items-center gap-3 p-3">
              <input type="checkbox" name="userIds" value={u.id} checked={picked.includes(u.id)} onChange={() => toggle(u.id)} className="h-4 w-4 accent-primary" />
              <span><span className="font-medium">{u.name}</span> <span className="text-sm text-on-surface-variant">{u.email}</span></span>
            </label>
          </li>
        ))}
      </ul>
      {state?.error && <p role="alert" className="text-sm text-error">{state.error}</p>}
      <button disabled={pending || picked.length === 0} className="rounded-full bg-primary px-5 py-2 font-medium text-on-primary disabled:opacity-50">
        {kind === "GROUP" ? `Start group (${picked.length})` : "Start chat"}
      </button>
    </form>
  );
}
