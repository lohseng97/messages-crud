"use client";

import { useActionState } from "react";
import type { ProjectState } from "@/app/actions/projects";

export default function ProjectForm({
  action,
  initial,
  submitLabel,
}: {
  action: (s: ProjectState, f: FormData) => Promise<ProjectState>;
  initial?: { name: string; description: string };
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const fe = state?.fieldErrors ?? {};
  return (
    <form action={formAction} className="space-y-4">
      {state?.error && <p role="alert" className="text-sm text-error">{state.error}</p>}
      <label className="block text-sm">
        <span className="mb-1 block font-medium">Name</span>
        <input name="name" defaultValue={initial?.name} required className="w-full rounded-lg border border-outline bg-transparent px-3 py-2" />
        {fe.name?.map((e) => <span key={e} className="text-xs text-error">{e}</span>)}
      </label>
      <label className="block text-sm">
        <span className="mb-1 block font-medium">Description</span>
        <textarea name="description" defaultValue={initial?.description} rows={4} className="w-full rounded-lg border border-outline bg-transparent px-3 py-2" />
      </label>
      <button disabled={pending} className="rounded-full bg-primary px-5 py-2 font-medium text-on-primary disabled:opacity-60">
        {pending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
