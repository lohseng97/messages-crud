import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getUser } from "@/lib/dal";
import { sameOrigin } from "@/lib/messaging";
import { imageStorage } from "@/lib/storage";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!sameOrigin(req)) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const m = await db.message.findUnique({ where: { id } });
  // Only the sender may unsend; 404 (not 403) so message ids can't be probed.
  if (!m || m.senderId !== user.id) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (m.unsentAt) return NextResponse.json({ ok: true });

  await db.message.update({ where: { id }, data: { unsentAt: new Date(), body: "", imageName: null, imageMime: null } });
  await imageStorage.delete(m.imageName); // content is actually destroyed, not just hidden
  return NextResponse.json({ ok: true });
}
