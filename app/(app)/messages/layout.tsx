import Link from "next/link";
import ConversationList from "@/components/ConversationList";
import { requireUser } from "@/lib/dal";
import { listConversations } from "@/lib/messaging";

export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const me = await requireUser();
  const convs = await listConversations(me.id);
  return (
    <div className="flex h-[calc(100vh-57px)] min-h-0">
      <aside className="flex w-72 shrink-0 flex-col border-r border-outline-variant bg-surface-container max-sm:w-24">
        <div className="flex items-center justify-between p-4">
          <h2 className="text-xl font-bold max-sm:hidden">Messages</h2>
          <Link href="/messages/new" aria-label="New message" title="New message" className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-on-primary">✎</Link>
        </div>
        <ConversationList initial={convs} />
      </aside>
      <section className="flex min-w-0 flex-1 flex-col">{children}</section>
    </div>
  );
}
