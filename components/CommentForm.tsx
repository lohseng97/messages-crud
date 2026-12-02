"use client";

import { useActionState, useEffect, useRef } from "react";
import { addComment } from "@/app/actions/tasks";

export default function CommentForm({ taskId }: { taskId: string }) {
  const [state, action, pending] = useActionState(addComment.bind(null, taskId), undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-2">
      <textarea name="body" rows={2} placeholder="Add a comment…" required maxLength={2000} className="w-full rounded-lg border border-outline bg-transparent px-3 py-2 text-sm" />
      {state?.fieldErrors?.body && <p className="text-xs text-error">{state.fieldErrors.body[0]}</p>}
      <button disabled={pending} className="rounded-full bg-primary px-4 py-1.5 text-sm font-medium text-on-primary disabled:opacity-60">Comment</button>
    </form>
  );
}
