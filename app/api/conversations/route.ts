import { NextResponse } from "next/server";
import { getUser } from "@/lib/dal";
import { listConversations } from "@/lib/messaging";

/** Sidebar summaries (titles, previews, unread counts) for the signed-in user. */
export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(
    { conversations: await listConversations(user.id) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
