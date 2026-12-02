import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUser } from "@/lib/dal";
import { rateLimit } from "@/lib/ratelimit";
import {
  MAX_IMAGE_BYTES, accessibleConversation, loadMessages, markRead, sameOrigin, saveImage, sniffImage,
} from "@/lib/messaging";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_: Request, { params }: Ctx) {
  const { id } = await params;
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await accessibleConversation(user.id, id))) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await markRead(user.id, id);
  return NextResponse.json({ messages: await loadMessages(id) }, { headers: { "Cache-Control": "no-store" } });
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
    imageName = await saveImage(buf, type.ext);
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
