import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUser } from "@/lib/dal";
import { rateLimit } from "@/lib/ratelimit";
import {
  MAX_IMAGE_BYTES, accessibleConversation, canAccessConversation, loadMessageChanges,
  loadMessages, markRead, sameOrigin, sniffImage,
} from "@/lib/messaging";
import { EPOCH_CURSOR, nextCursor } from "@/lib/message-feed";
import { imageStorage } from "@/lib/storage";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Without `?after`: full recent history, and the conversation is marked read (the user opened it).
 * With `?after=<cursor>`: messages created or unsent since (cursor - OVERLAP_MS), plus the next cursor.
 * The overlap re-sends a few recent messages for a short time after activity; the client merges by id.
 * markRead runs only when a message from someone else was created after the cursor itself, so an
 * idle poll returns an empty list and performs no write.
 */
export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await canAccessConversation(user.id, id))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const headers = { "Cache-Control": "no-store" };

  const after = parseCursor(new URL(req.url).searchParams.get("after"));
  if (!after) {
    await markRead(user.id, id);
    const messages = await loadMessages(id);
    return NextResponse.json({ messages, cursor: nextCursor(messages, EPOCH_CURSOR, new Date()) }, { headers });
  }

  const feed = await loadMessageChanges(id, after);
  const newFromOthers = feed.messages.some((m) => m.senderId !== user.id && new Date(m.createdAt) > after);
  if (newFromOthers) await markRead(user.id, id);
  return NextResponse.json(
    {
      messages: feed.messages,
      cursor: nextCursor(feed.messages, after.toISOString(), new Date()),
      ...(feed.reset ? { reset: true } : {}),
    },
    { headers }
  );
}

function parseCursor(value: string | null): Date | null {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isNaN(t) ? null : new Date(t);
}

export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!sameOrigin(req)) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await accessibleConversation(user.id, id))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!rateLimit(`msg:${user.id}`, 30, 60_000)) return NextResponse.json({ error: "Slow down" }, { status: 429 });

  const fd = await req.formData();
  const body = String(fd.get("body") ?? "").trim();
  const file = fd.get("image");
  if (body.length > 4000) return NextResponse.json({ error: "Message too long" }, { status: 400 });

  let imageName: string | null = null;
  let imageMime: string | null = null;
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_IMAGE_BYTES) return NextResponse.json({ error: "Image must be under 5 MB" }, { status: 413 });
    const buf = Buffer.from(await file.arrayBuffer());
    const type = sniffImage(buf);
    if (!type) return NextResponse.json({ error: "Only PNG, JPEG, GIF or WebP images" }, { status: 415 });
    imageName = await imageStorage.save(buf, type.ext);
    imageMime = type.mime;
  }
  if (!body && !imageName) return NextResponse.json({ error: "Empty message" }, { status: 400 });

  await db.$transaction([
    db.message.create({ data: { conversationId: id, senderId: user.id, body, imageName, imageMime } }),
    db.conversation.update({ where: { id }, data: { updatedAt: new Date() } }),
  ]);
  await markRead(user.id, id);
  return NextResponse.json({ ok: true }, { status: 201 });
}
