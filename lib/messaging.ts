import "server-only";
import { db } from "./db";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

export const UPLOAD_DIR = path.join(process.cwd(), "uploads");
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** The conversation if the user may read/post in it: ALL (everyone) or a member of DIRECT/GROUP. */
export async function accessibleConversation(userId: string, conversationId: string) {
  const c = await db.conversation.findUnique({
    where: { id: conversationId },
    include: { members: { include: { user: { select: { id: true, name: true } } } } },
  });
  if (!c) return null;
  if (c.kind === "ALL" || c.members.some((m) => m.userId === userId)) return c;
  return null;
}

export function conversationTitle(
  c: { kind: string; name: string | null; members: { user: { id: string; name: string } }[] },
  meId: string
) {
  if (c.kind === "ALL") return c.name ?? "Everyone";
  if (c.kind === "GROUP") return c.name || c.members.map((m) => m.user.name).filter(Boolean).join(", ");
  return c.members.find((m) => m.user.id !== meId)?.user.name ?? "Unknown";
}

/** Identify image type from magic bytes; never trust the client's MIME or filename. */
export function sniffImage(buf: Buffer): { mime: string; ext: string } | null {
  if (buf.length > 12) {
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { mime: "image/png", ext: "png" };
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
    if (buf.toString("ascii", 0, 4) === "GIF8") return { mime: "image/gif", ext: "gif" };
    if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

export async function saveImage(buf: Buffer, ext: string) {
  await mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${randomBytes(16).toString("hex")}.${ext}`;
  await writeFile(path.join(UPLOAD_DIR, name), buf, { flag: "wx" });
  return name;
}

export async function deleteImage(name: string | null) {
  if (!name || !/^[a-f0-9]{32}\.(png|jpg|gif|webp)$/.test(name)) return;
  await unlink(path.join(UPLOAD_DIR, name)).catch(() => {});
}

export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

export type MessageDTO = {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
  hasImage: boolean;
  createdAt: string;
  unsent: boolean;
  /** Latest of createdAt and unsentAt: the message's last visible change. Used as the poll cursor. */
  changedAt: string;
};

/** Cursor to use when a conversation has no messages yet. */
export const EPOCH_CURSOR = new Date(0).toISOString();
/** More changes than this in one poll means the client should reload its list instead. */
export const CHANGE_FEED_LIMIT = 200;

const messageInclude = { sender: { select: { name: true } } } as const;

function toMessageDTO(m: {
  id: string;
  senderId: string;
  body: string;
  imageName: string | null;
  createdAt: Date;
  unsentAt: Date | null;
  sender: { name: string };
}): MessageDTO {
  const changed = m.unsentAt && m.unsentAt > m.createdAt ? m.unsentAt : m.createdAt;
  return {
    id: m.id,
    senderId: m.senderId,
    senderName: m.sender.name,
    body: m.unsentAt ? "" : m.body,
    hasImage: !m.unsentAt && !!m.imageName,
    createdAt: m.createdAt.toISOString(),
    unsent: !!m.unsentAt,
    changedAt: changed.toISOString(),
  };
}

/** Latest `changedAt` in the list, or `fallback` if the list is empty. */
export function feedCursor(messages: MessageDTO[], fallback: string) {
  return messages.reduce((max, m) => (m.changedAt > max ? m.changedAt : max), fallback);
}

/** The most recent `take` messages, oldest first (full history for a first load). */
export async function loadMessages(conversationId: string, take = 100): Promise<MessageDTO[]> {
  const rows = await db.message.findMany({
    where: { conversationId },
    orderBy: { createdAt: "desc" },
    take,
    include: messageInclude,
  });
  return rows.reverse().map(toMessageDTO);
}

/**
 * Messages created or unsent after `after`, oldest first. An unsend changes unsentAt but not
 * createdAt, so both columns are checked. `reset` means too many changes to send incrementally:
 * the caller should replace its list with `messages` (the recent history).
 */
export async function loadMessageChanges(conversationId: string, after: Date) {
  // Two index seeks ([conversationId, createdAt] and [conversationId, unsentAt]) instead of one OR,
  // which SQLite would answer by scanning the whole conversation.
  const [created, unsent] = await Promise.all([
    db.message.findMany({
      where: { conversationId, createdAt: { gt: after } },
      orderBy: { createdAt: "asc" },
      take: CHANGE_FEED_LIMIT,
      include: messageInclude,
    }),
    db.message.findMany({
      where: { conversationId, unsentAt: { gt: after } },
      orderBy: { createdAt: "asc" },
      take: CHANGE_FEED_LIMIT,
      include: messageInclude,
    }),
  ]);
  if (created.length === CHANGE_FEED_LIMIT || unsent.length === CHANGE_FEED_LIMIT) {
    return { reset: true, messages: await loadMessages(conversationId) };
  }
  const byId = new Map<string, (typeof created)[number]>();
  for (const m of [...created, ...unsent]) byId.set(m.id, m);
  const rows = [...byId.values()].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  return { reset: false, messages: rows.map(toMessageDTO) };
}

/** Cheap access check for read-only polling (one query, no member list). */
export async function canAccessConversation(userId: string, conversationId: string) {
  const c = await db.conversation.findFirst({
    where: { id: conversationId, OR: [{ kind: "ALL" }, { members: { some: { userId } } }] },
    select: { id: true },
  });
  return !!c;
}

export async function markRead(userId: string, conversationId: string) {
  await db.conversationMember.upsert({
    where: { conversationId_userId: { conversationId, userId } },
    update: { lastReadAt: new Date() },
    create: { conversationId, userId },
  });
}

export async function ensureAllChannel() {
  return (
    (await db.conversation.findFirst({ where: { kind: "ALL" } })) ??
    db.conversation.create({ data: { kind: "ALL", name: "Everyone" } })
  );
}

export async function listConversations(userId: string) {
  await ensureAllChannel();
  const convs = await db.conversation.findMany({
    where: { OR: [{ kind: "ALL" }, { members: { some: { userId } } }] },
    orderBy: { updatedAt: "desc" },
    include: {
      members: { include: { user: { select: { id: true, name: true } } } },
      messages: { orderBy: { createdAt: "desc" }, take: 1, include: { sender: { select: { name: true } } } },
    },
  });
  return Promise.all(
    convs.map(async (c) => {
      const mine = c.members.find((m) => m.userId === userId);
      const unread = await db.message.count({
        where: {
          conversationId: c.id,
          senderId: { not: userId },
          unsentAt: null,
          ...(mine ? { createdAt: { gt: mine.lastReadAt } } : {}),
        },
      });
      const last = c.messages[0];
      const preview = !last
        ? "No messages yet"
        : last.unsentAt
          ? `${last.senderId === userId ? "You" : last.sender.name} unsent a message`
          : last.body || "📷 Photo";
      return { id: c.id, kind: c.kind, title: conversationTitle(c, userId), preview, unread, at: (last?.createdAt ?? c.createdAt).toISOString() };
    })
  );
}
