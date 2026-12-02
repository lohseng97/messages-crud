import { notFound } from "next/navigation";
import Thread from "@/components/Thread";
import { requireUser } from "@/lib/dal";
import { accessibleConversation, conversationTitle, loadMessages, markRead } from "@/lib/messaging";

export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireUser();
  const conv = await accessibleConversation(me.id, id);
  if (!conv) notFound();
  await markRead(me.id, id);
  const subtitle =
    conv.kind === "ALL" ? "Everyone in the workspace" : conv.kind === "GROUP" ? `${conv.members.length} people` : "";
  return (
    <Thread
      key={id}
      conversationId={id}
      meId={me.id}
      title={conversationTitle(conv, me.id)}
      subtitle={subtitle}
      showNames={conv.kind !== "DIRECT"}
      initial={await loadMessages(id)}
    />
  );
}
