import Link from "next/link";
import ConversationList from "@/components/ConversationList";
import MessagesShell from "@/components/MessagesShell";
import { requireUser } from "@/lib/dal";
import { listConversations } from "@/lib/messaging";

export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const me = await requireUser();
  const convs = await listConversations(me.id);
  const list = (
    <>
      <div className="flex items-center justify-between p-4">
        <h2 className="text-xl font-bold">Messages</h2>
        <Link href="/messages/new" aria-label="New message" title="New message" className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-on-primary sm:h-8 sm:w-8">✎</Link>
      </div>
      <ConversationList initial={convs} />
    </>
  );
  return <MessagesShell list={list}>{children}</MessagesShell>;
}
