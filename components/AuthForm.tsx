"use client";

import { useActionState } from "react";
import Link from "next/link";
import type { AuthState } from "@/app/actions/auth";

type Props = {
  mode: "login" | "signup";
  action: (s: AuthState, f: FormData) => Promise<AuthState>;
};

export default function AuthForm({ mode, action }: Props) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const signup = mode === "signup";
  const fe = state?.fieldErrors ?? {};

  return (
    <form action={formAction} className="w-full max-w-sm space-y-4 rounded-2xl border border-outline-variant bg-surface-container-lowest p-8 shadow-sm">
      <h1 className="text-2xl font-semibold">{signup ? "Create account" : "Sign in"}</h1>
      {state?.error && <p role="alert" className="rounded-lg bg-error-container p-2 text-sm text-on-error-container">{state.error}</p>}
      {signup && <Field name="name" label="Name" errors={fe.name} autoComplete="name" />}
      <Field name="email" label="Email" type="email" errors={fe.email} autoComplete="email" />
      <Field name="password" label="Password" type="password" errors={fe.password} autoComplete={signup ? "new-password" : "current-password"} />
      <button disabled={pending} className="w-full rounded-full bg-primary py-2.5 font-medium text-on-primary disabled:opacity-60">
        {pending ? "Please wait…" : signup ? "Sign up" : "Sign in"}
      </button>
      <p className="text-center text-sm text-on-surface-variant">
        {signup ? "Have an account? " : "New here? "}
        <Link className="text-primary" href={signup ? "/login" : "/signup"}>{signup ? "Sign in" : "Create one"}</Link>
      </p>
    </form>
  );
}

function Field({ name, label, errors, type = "text", autoComplete }: { name: string; label: string; errors?: string[]; type?: string; autoComplete?: string }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{label}</span>
      <input name={name} type={type} required autoComplete={autoComplete} className="w-full rounded-lg border border-outline bg-transparent px-3 py-2 outline-none focus:border-primary" />
      {errors?.map((e) => <span key={e} className="mt-1 block text-xs text-error">{e}</span>)}
    </label>
  );
}
