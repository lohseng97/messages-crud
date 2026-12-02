"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/dal";
import { newConversationSchema } from "@/lib/validators";

export type NewConvState = { error?: string } | undefined;

export async function startConversation(_: NewConvState, fd: FormData): Promise<NewConvState> {
  const me = await requireUser();
  const parsed = newConversationSchema.safeParse({
    kind: fd.get("kind"),
    name: fd.get("name") || undefined,
    userIds: fd.getAll("userIds").map(String),
  });
  if (!parsed.success) return { error: "Pick at least one person" };

  const others = [...new Set(parsed.data.userIds)].filter((id) => id !== me.id);
  const found = await db.user.findMany({ where: { id: { in: others } }, select: { id: true } });
  const ids = found.map((u) => u.id);

  let convId: string;
  if (parsed.data.kind === "DIRECT") {
    if (ids.length !== 1) return { error: "Pick exactly one person for a direct message" };
    const directKey = [me.id, ids[0]].sort().join(":");
    // Reuse the existing 1:1 thread so there is only ever one per pair.
    const existing = await db.conversation.findUnique({ where: { directKey } });
    convId =
      existing?.id ??
      (
        await db.conversation.create({
          data: {
            kind: "DIRECT", directKey, createdById: me.id,
            members: { create: [{ userId: me.id }, { userId: ids[0] }] },
          },
        })
      ).id;
  } else {
    if (ids.length < 2) return { error: "A group needs at least two other people" };
    convId = (
      await db.conversation.create({
        data: {
          kind: "GROUP", name: parsed.data.name ?? null, createdById: me.id,
          members: { create: [me.id, ...ids].map((userId) => ({ userId })) },
        },
      })
    ).id;
  }
  revalidatePath("/messages");
  redirect(`/messages/${convId}`);
}
