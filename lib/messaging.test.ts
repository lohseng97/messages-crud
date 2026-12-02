// DB-backed tests for the change feed. Uses a throwaway SQLite file (prisma/test.db), migrated fresh.
// Run with: npm run test:db  (needs --conditions=react-server so "server-only" resolves to nothing).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { rmSync } from "node:fs";
import path from "node:path";

const DB_FILE = path.join(process.cwd(), "prisma", "test.db");
const T = Date.parse("2026-12-02T10:00:00.000Z");

type Mod = typeof import("./messaging");
type Db = (typeof import("./db"))["db"];
let mod: Mod;
let db: Db;
let sender: string;
let reader: string;

before(async () => {
  process.env.DATABASE_URL = "file:./test.db";
  rmSync(DB_FILE, { force: true });
  execSync("npx prisma migrate deploy", { env: process.env, stdio: "pipe" });
  mod = await import("./messaging");
  ({ db } = await import("./db"));
  sender = (await db.user.create({ data: { email: "sender@test.invalid", name: "Sender", passwordHash: "x" } })).id;
  reader = (await db.user.create({ data: { email: "reader@test.invalid", name: "Reader", passwordHash: "x" } })).id;
});

after(async () => {
  await db?.$disconnect();
  rmSync(DB_FILE, { force: true });
  rmSync(`${DB_FILE}-journal`, { force: true });
});

/** A fresh DIRECT conversation between sender and reader, so each test sees only its own messages. */
async function newConversation() {
  const c = await db.conversation.create({
    data: {
      kind: "DIRECT",
      directKey: `${Math.random()}`,
      members: { create: [{ userId: sender }, { userId: reader }] },
    },
  });
  return c.id;
}

function at(ms: number) {
  return new Date(T + ms);
}

test("a message saved with a timestamp just before the cursor is still returned", async () => {
  const conv = await newConversation();
  const after = at(10_000);
  // Assigned at 7 s, committed after the reader's cursor (10 s) had already moved past it.
  await db.message.create({ data: { conversationId: conv, senderId: sender, body: "late", createdAt: at(7_000) } });
  const feed = await mod.loadMessageChanges(conv, after);
  assert.deepEqual(feed.messages.map((m) => m.body), ["late"]);
  assert.equal(feed.reset, false);
});

test("messages created well before the overlap window are not returned", async () => {
  const conv = await newConversation();
  const after = at(10_000);
  await db.message.create({ data: { conversationId: conv, senderId: sender, body: "old", createdAt: at(4_000) } });
  const feed = await mod.loadMessageChanges(conv, after);
  assert.deepEqual(feed.messages, []);
});

test("an unsend of an already-delivered message is returned even though its createdAt is old", async () => {
  const conv = await newConversation();
  const after = at(20_000);
  await db.message.create({
    data: { conversationId: conv, senderId: sender, body: "", createdAt: at(1_000), unsentAt: at(20_500) },
  });
  const feed = await mod.loadMessageChanges(conv, after);
  assert.equal(feed.messages.length, 1);
  assert.equal(feed.messages[0].unsent, true);
  assert.equal(feed.messages[0].body, "");
});

test("a message both created and unsent inside the window appears once", async () => {
  const conv = await newConversation();
  const after = at(10_000);
  await db.message.create({
    data: { conversationId: conv, senderId: sender, body: "", createdAt: at(12_000), unsentAt: at(13_000) },
  });
  const feed = await mod.loadMessageChanges(conv, after);
  assert.equal(feed.messages.length, 1);
});

test("a flood of changes beyond the feed limit asks the client to reload", async () => {
  const conv = await newConversation();
  await db.message.createMany({
    data: Array.from({ length: mod.CHANGE_FEED_LIMIT }, (_, i) => ({
      conversationId: conv,
      senderId: sender,
      body: `m${i}`,
      createdAt: at(100_000 + i),
    })),
  });
  const feed = await mod.loadMessageChanges(conv, at(0));
  assert.equal(feed.reset, true);
});

test("CONVERSATION_LIST_LIMIT parsing: default, integer, and clamp to 10..500", () => {
  assert.equal(mod.parseListLimit(undefined), 100);
  assert.equal(mod.parseListLimit(""), 100);
  assert.equal(mod.parseListLimit("abc"), 100);
  assert.equal(mod.parseListLimit("75"), 75);
  assert.equal(mod.parseListLimit("5"), 10);
  assert.equal(mod.parseListLimit("100000"), 500);
});
