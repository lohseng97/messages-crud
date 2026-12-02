"use client";

import { useActionState, useState } from "react";
import { deleteComment, editComment } from "@/app/actions/tasks";

type C = { id: string; body: string; author: string; createdAt: string; edited: boolean };

export default function CommentItem({ c, canEdit, canDelete }: { c: C; canEdit: boolean; canDelete: boolean }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(async (s: Awaited<ReturnType<typeof editComment>>, fd: FormData) => {
    const r = await editComment(c.id, s, fd);
    if (r?.ok) setEditing(false);
    return r;
  }, undefined);

  return (
    <li className="rounded-xl border border-black/10 p-3 dark:border-white/10">
      <div className="flex items-baseline gap-2 text-xs text-neutral-500">
        <span className="font-medium text-foreground">{c.author}</span>
        <time dateTime={c.createdAt}>{new Date(c.createdAt).toLocaleString()}</time>
        {c.edited && <span>(edited)</span>}
        <span className="ml-auto flex gap-3">
          {canEdit && !editing && <button onClick={() => setEditing(true)}>Edit</button>}
          {canDelete && <button onClick={() => confirm("Delete this comment?") && deleteComment(c.id)} className="text-red-600">Delete</button>}
        </span>
      </div>
      {editing ? (
        <form action={action} className="mt-2 space-y-2">
          <textarea name="body" defaultValue={c.body} rows={3} className="w-full rounded-lg border border-black/15 bg-transparent px-3 py-2 text-sm dark:border-white/20" />
          {state?.fieldErrors?.body && <p className="text-xs text-red-600">{state.fieldErrors.body[0]}</p>}
          <div className="flex gap-2 text-sm">
            <button disabled={pending} className="rounded-full bg-[#0b84fe] px-3 py-1 text-white">Save</button>
            <button type="button" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </form>
      ) : (
        <p className="mt-1 whitespace-pre-wrap text-sm">{c.body}</p>
      )}
    </li>
  );
}
