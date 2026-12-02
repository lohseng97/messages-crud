import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUser } from "@/lib/dal";
import { UPLOAD_DIR, accessibleConversation } from "@/lib/messaging";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });

  const m = await db.message.findUnique({ where: { id } });
  if (!m || m.unsentAt || !m.imageName || !m.imageMime) return new NextResponse("Not found", { status: 404 });
  if (!(await accessibleConversation(user.id, m.conversationId))) return new NextResponse("Not found", { status: 404 });
  if (!/^[a-f0-9]{32}\.(png|jpg|gif|webp)$/.test(m.imageName)) return new NextResponse("Not found", { status: 404 });

  try {
    const data = await readFile(path.join(UPLOAD_DIR, m.imageName));
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": m.imageMime,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return new NextResponse("Not found", { status: 404 });
  }
}
