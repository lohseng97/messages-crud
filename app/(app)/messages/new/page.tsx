import Link from "next/link";
import BackToMessages from "@/components/BackToMessages";
import NewMessageForm from "@/components/NewMessageForm";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/dal";
import { ensureAllChannel } from "@/lib/messaging";

export default async function NewMessage() {
  const me = await requireUser();
  const [users, all] = await Promise.all([
    db.user.findMany({ where: { id: { not: me.id } }, select: { id: true, name: true, email: true }, orderBy: { name: "asc" } }),
    ensureAllChannel(),
  ]);
  return (
    <div className="mx-auto w-full max-w-lg space-y-6 overflow-y-auto p-6">
      <div className="flex items-center gap-1">
        <BackToMessages className="-ml-3" />
        <h1 className="text-2xl font-semibold">New message</h1>
      </div>
      <Link href={`/messages/${all.id}`} className="block rounded-2xl bg-primary p-4 text-on-primary">
        <span className="font-semibold">📣 Message everyone</span>
        <span className="block text-sm opacity-90">Send to all users in the workspace</span>
      </Link>
      <NewMessageForm users={users} />
    </div>
  );
}
