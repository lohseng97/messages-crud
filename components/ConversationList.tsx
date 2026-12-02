"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ConversationSummary } from "@/lib/messaging";

const KIND_LABEL: Record<string, string> = { ALL: "📣", GROUP: "👥", DIRECT: "" };

/**
 * Sidebar rows. Starts from the server-rendered list and refreshes only this list from
 * /api/conversations, so the open thread is not re-rendered.
 */
export default function ConversationList({ initial, every = 5000 }: { initial: ConversationSummary[]; every?: number }) {
  const [convs, setConvs] = useState(initial);
  const [seen, setSeen] = useState(initial);

  // A server re-render (for example after starting a conversation) supplies a new list.
  if (seen !== initial) {
    setSeen(initial);
    setConvs(initial);
  }

  useEffect(() => {
    let active = true;
    const t = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await fetch("/api/conversations", { cache: "no-store" });
        if (r.ok && active) setConvs((await r.json()).conversations);
      } catch {}
    }, every);
    return () => {
      active = false;
      clearInterval(t);
    };
  }, [every]);

  return (
    <ul className="min-h-0 flex-1 overflow-y-auto">
      {convs.map((c) => (
        <li key={c.id}>
          <Link href={`/messages/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-on-surface/8">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-container font-medium text-on-primary-container">
              {KIND_LABEL[c.kind] || c.title.charAt(0).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1 max-sm:hidden">
              <span className="flex justify-between gap-2">
                <span className={`truncate ${c.unread ? "font-bold" : "font-semibold"}`}>{c.title}</span>
                <time className="shrink-0 text-xs text-on-surface-variant" dateTime={c.at}>{new Date(c.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</time>
              </span>
              <span className="block truncate text-sm text-on-surface-variant">{c.preview}</span>
            </span>
            {c.unread > 0 && <span className="h-3 w-3 shrink-0 rounded-full bg-primary" aria-label={`${c.unread} unread`} />}
          </Link>
        </li>
      ))}
    </ul>
  );
}
