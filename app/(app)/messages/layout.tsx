import Link from "next/link";
import Refresher from "@/components/Refresher";
import { requireUser } from "@/lib/dal";
import { listConversations } from "@/lib/messaging";

const KIND_LABEL: Record<string, string> = { ALL: "📣", GROUP: "👥", DIRECT: "" };

export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const me = await requireUser();
  const convs = await listConversations(me.id);
  return (
    <div className="flex h-[calc(100vh-57px)] min-h-0">
      <Refresher />
      <aside className="flex w-72 shrink-0 flex-col border-r border-black/10 bg-[#f6f6f8] dark:border-white/10 dark:bg-[#1c1c1e] max-sm:w-24">
        <div className="flex items-center justify-between p-4">
          <h2 className="text-xl font-bold max-sm:hidden">Messages</h2>
          <Link href="/messages/new" aria-label="New message" title="New message" className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0b84fe] text-white">✎</Link>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {convs.map((c) => (
            <li key={c.id}>
              <Link href={`/messages/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-black/5 dark:hover:bg-white/5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#a5aab5] to-[#858a96] font-medium text-white">
                  {KIND_LABEL[c.kind] || c.title.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1 max-sm:hidden">
                  <span className="flex justify-between gap-2">
                    <span className={`truncate ${c.unread ? "font-bold" : "font-semibold"}`}>{c.title}</span>
                    <time className="shrink-0 text-xs text-neutral-500" dateTime={c.at}>{new Date(c.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</time>
                  </span>
                  <span className="block truncate text-sm text-neutral-500">{c.preview}</span>
                </span>
                {c.unread > 0 && <span className="h-3 w-3 shrink-0 rounded-full bg-[#0b84fe]" aria-label={`${c.unread} unread`} />}
              </Link>
            </li>
          ))}
        </ul>
      </aside>
      <section className="flex min-w-0 flex-1 flex-col">{children}</section>
    </div>
  );
}
