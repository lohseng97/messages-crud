"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { MessageDTO } from "@/lib/messaging";

type Props = {
  conversationId: string;
  meId: string;
  title: string;
  subtitle: string;
  showNames: boolean;
  initial: MessageDTO[];
};

const GAP_MS = 10 * 60_000; // show a timestamp after a 10 min pause
const EPOCH = "1970-01-01T00:00:00.000Z";

/** Latest change (createdAt or unsentAt) seen in a list; the next poll asks for changes after it. */
function latestChange(list: MessageDTO[]) {
  return list.reduce((max, m) => (m.changedAt > max ? m.changedAt : max), EPOCH);
}

/** Upserts by id, keeping order. An unknown message older than the loaded window is dropped. */
function mergeMessages(prev: MessageDTO[], incoming: MessageDTO[]): MessageDTO[] {
  const first = prev[0]?.createdAt;
  const byId = new Map(prev.map((m) => [m.id, m] as const));
  for (const m of incoming) {
    if (!byId.has(m.id) && first && m.createdAt < first) continue;
    byId.set(m.id, m);
  }
  return [...byId.values()];
}

export default function Thread({ conversationId, meId, title, subtitle, showNames, initial }: Props) {
  const [messages, setMessages] = useState(initial);
  const cursor = useRef(latestChange(initial));
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const fileInput = useRef<HTMLInputElement>(null);

  // Incremental: only messages created or unsent since the cursor. Idle polls come back empty.
  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/conversations/${conversationId}/messages?after=${encodeURIComponent(cursor.current)}`, { cache: "no-store" });
      if (!r.ok) return;
      const data: { messages: MessageDTO[]; cursor: string; reset?: boolean } = await r.json();
      if (data.cursor > cursor.current) cursor.current = data.cursor;
      if (data.reset) setMessages(data.messages);
      else if (data.messages.length) setMessages((prev) => mergeMessages(prev, data.messages));
    } catch {}
  }, [conversationId]);

  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && load(), 2500);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function pick(f: File | null) {
    if (preview) URL.revokeObjectURL(preview);
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
    if (!f && fileInput.current) fileInput.current.value = "";
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (sending || (!text.trim() && !file)) return;
    setSending(true);
    setError(null);
    const fd = new FormData();
    fd.set("body", text);
    if (file) fd.set("image", file);
    const r = await fetch(`/api/conversations/${conversationId}/messages`, { method: "POST", body: fd });
    setSending(false);
    if (!r.ok) return setError((await r.json().catch(() => null))?.error ?? "Failed to send");
    setText("");
    pick(null);
    stick.current = true;
    await load();
  }

  async function unsend(id: string) {
    setMenuFor(null);
    // Optimistic: show as unsent immediately, reconcile on next poll.
    setMessages((ms) => ms.map((m) => (m.id === id ? { ...m, unsent: true, body: "", hasImage: false } : m)));
    const r = await fetch(`/api/messages/${id}/unsend`, { method: "POST" });
    if (!r.ok) setError("Couldn't unsend");
    load();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-[var(--background)]">
      <header className="border-b border-outline-variant bg-surface-container/80 py-2 text-center backdrop-blur">
        <div className="font-semibold">{title}</div>
        {subtitle && <div className="text-xs text-on-surface-variant">{subtitle}</div>}
      </header>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="flex-1 overflow-y-auto px-4 py-3"
      >
        {messages.length === 0 && <p className="mt-10 text-center text-sm text-on-surface-variant">No messages yet. Say hi 👋</p>}
        {messages.map((m, i) => {
          const prev = messages[i - 1];
          const next = messages[i + 1];
          const mine = m.senderId === meId;
          const t = new Date(m.createdAt).getTime();
          const showTime = !prev || t - new Date(prev.createdAt).getTime() > GAP_MS;
          const firstOfRun = showTime || prev.senderId !== m.senderId;
          const lastOfRun = !next || next.senderId !== m.senderId || new Date(next.createdAt).getTime() - t > GAP_MS;
          return (
            <div key={m.id}>
              {showTime && (
                <div className="my-3 text-center text-xs text-on-surface-variant">
                  {new Date(m.createdAt).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}
                </div>
              )}
              <div className={`flex flex-col ${mine ? "items-end" : "items-start"} ${firstOfRun ? "mt-2" : "mt-0.5"}`}>
                {showNames && !mine && firstOfRun && <span className="mb-0.5 ml-3 text-xs text-on-surface-variant">{m.senderName}</span>}
                {m.unsent ? (
                  <span className="px-3 py-1 text-xs italic text-on-surface-variant">{mine ? "You" : m.senderName} unsent a message</span>
                ) : (
                  <>
                    <div className={`group relative flex max-w-[75%] flex-col gap-1 ${mine ? "items-end" : "items-start"}`}>
                      {m.hasImage && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={`/api/images/${m.id}`} alt="Shared photo" loading="lazy" className="max-h-80 max-w-full rounded-[18px] object-cover" onLoad={() => { if (stick.current && scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight; }} />
                      )}
                      {m.body && (
                        <button
                          type="button"
                          disabled={!mine}
                          onClick={() => setMenuFor(menuFor === m.id ? null : m.id)}
                          className={`bubble ${mine ? "bubble-out" : "bubble-in"} ${lastOfRun ? "tail" : ""} cursor-default whitespace-pre-wrap break-words text-left`}
                        >
                          {m.body}
                        </button>
                      )}
                      {mine && !m.body && m.hasImage && (
                        <button type="button" onClick={() => setMenuFor(menuFor === m.id ? null : m.id)} className="text-xs text-on-surface-variant">⋯</button>
                      )}
                    </div>
                    {mine && menuFor === m.id && (
                      <button onClick={() => unsend(m.id)} className="mt-1 rounded-full bg-surface-container-highest px-3 py-1 text-xs font-medium text-error">
                        Unsend
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {error && <p role="alert" className="px-4 pb-1 text-xs text-error">{error}</p>}
      {preview && (
        <div className="flex items-center gap-2 px-4 pb-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Attachment preview" className="h-16 rounded-xl" />
          <button type="button" onClick={() => pick(null)} className="text-xs text-on-surface-variant">Remove</button>
        </div>
      )}
      <form onSubmit={send} className="flex items-end gap-2 border-t border-outline-variant p-3">
        <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden onChange={(e) => pick(e.target.files?.[0] ?? null)} />
        <button type="button" aria-label="Attach photo" onClick={() => fileInput.current?.click()} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-container-highest text-xl text-on-surface-variant">+</button>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
          rows={1}
          maxLength={4000}
          placeholder="iMessage"
          className="max-h-32 min-h-9 flex-1 resize-none rounded-[18px] border border-outline bg-transparent px-4 py-1.5 outline-none"
        />
        <button disabled={sending || (!text.trim() && !file)} aria-label="Send" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-on-primary disabled:opacity-40">↑</button>
      </form>
    </div>
  );
}
