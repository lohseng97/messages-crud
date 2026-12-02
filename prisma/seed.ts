import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

async function main() {
  const pw = await bcrypt.hash("password123", 10); // demo only
  const users = [
    { email: "admin@example.com", name: "Alex Admin", role: "admin" },
    { email: "sam@example.com", name: "Sam Member", role: "member" },
    { email: "val@example.com", name: "Val Viewer", role: "viewer" },
  ];
  const created = [];
  for (const u of users) {
    created.push(
      await db.user.upsert({ where: { email: u.email }, update: {}, create: { ...u, passwordHash: pw } })
    );
  }
  const exists = await db.conversation.findFirst({ where: { kind: "ALL" } });
  if (!exists) {
    const all = await db.conversation.create({ data: { kind: "ALL", name: "Everyone" } });
    await db.message.create({
      data: { conversationId: all.id, senderId: created[0].id, body: "Welcome to TaskBoard 👋" },
    });
  }
  if ((await db.project.count()) === 0) {
    await db.project.create({
      data: { name: "Website relaunch", description: "Q1 marketing site refresh", ownerId: created[0].id },
    });
  }
}
main().finally(() => db.$disconnect());
