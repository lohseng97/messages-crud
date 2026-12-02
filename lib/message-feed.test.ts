import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EPOCH_CURSOR, OVERLAP_MS, laterCursor, lastChangeAt, latestChange, mergeMessages, nextCursor, overlapSince,
  type MessageDTO,
} from "./message-feed";

const T0 = Date.parse("2026-12-02T10:00:00.000Z");
const at = (ms: number) => new Date(T0 + ms).toISOString();

function msg(id: string, createdMs: number, extra: Partial<MessageDTO> = {}): MessageDTO {
  const createdAt = at(createdMs);
  return {
    id,
    senderId: "u1",
    senderName: "Sam",
    body: `body ${id}`,
    hasImage: false,
    createdAt,
    unsent: false,
    changedAt: createdAt,
    ...extra,
  };
}

test("lastChangeAt uses the unsend time only when it is later than creation", () => {
  const created = new Date(T0);
  assert.equal(lastChangeAt({ createdAt: created, unsentAt: null }).getTime(), T0);
  assert.equal(lastChangeAt({ createdAt: created, unsentAt: new Date(T0 + 500) }).getTime(), T0 + 500);
});

test("unsend of an already-delivered message propagates through a merge", () => {
  const prev = [msg("a", 0), msg("b", 1000)];
  const unsent = msg("b", 1000, { body: "", unsent: true, changedAt: at(2000) });
  const next = mergeMessages(prev, [unsent]);
  assert.notEqual(next, prev);
  assert.equal(next.length, 2, "replaced in place, not duplicated");
  assert.equal(next[1].unsent, true);
  assert.equal(next[1].body, "");
  assert.equal(next[0], prev[0], "untouched messages keep their object identity");
});

test("a message with an earlier timestamp arriving after a later one is merged and ordered", () => {
  const prev = [msg("a", 0), msg("c", 3000)];
  // Committed late: created at 2000 but saved after "c" (3000) was already shown.
  const late = msg("b", 2000);
  const next = mergeMessages(prev, [late], at(-60_000) as string);
  assert.deepEqual(next.map((m) => m.id), ["a", "b", "c"]);
});

test("equal createdAt values are ordered by id, so the order is deterministic", () => {
  const next = mergeMessages([msg("z", 1000)], [msg("m", 1000)], at(-1));
  assert.deepEqual(next.map((m) => m.id), ["m", "z"]);
});

test("an unknown message older than the loaded window is dropped", () => {
  const prev = [msg("a", 5000)];
  const old = msg("ancient", 1000);
  assert.equal(mergeMessages(prev, [old], at(2000)), prev, "nothing changed, so the same array comes back");
});

test("an empty poll leaves the state unchanged (same array object)", () => {
  const prev = [msg("a", 0)];
  assert.equal(mergeMessages(prev, []), prev);
});

test("re-sent identical messages from the overlap window do not count as a change", () => {
  const prev = [msg("a", 0), msg("b", 1000)];
  const resent = [msg("b", 1000)];
  assert.equal(mergeMessages(prev, resent), prev);
});

test("the cursor never moves backwards", () => {
  const after = at(10_000);
  // Messages older than the cursor (overlap re-sends) must not pull it back.
  const cursor = nextCursor([msg("a", 9_000)], after, new Date(T0 + 10_000));
  assert.ok(cursor >= after, `cursor ${cursor} regressed below ${after}`);
  assert.equal(laterCursor(at(5000), at(4000)), at(5000));
  assert.equal(laterCursor(at(4000), at(5000)), at(5000));
});

test("the cursor advances with the newest change seen", () => {
  const cursor = nextCursor([msg("a", 1000), msg("b", 4000, { changedAt: at(9000) })], at(0), new Date(T0));
  assert.equal(cursor, at(9000));
});

test("idle conversations drop out of the window (no permanent re-sends)", () => {
  // Newest message at 1000. After 60 s of silence the next cursor is the server clock minus the overlap.
  const newest = msg("a", 1000);
  const idleNow = new Date(T0 + 60_000);
  const cursor = nextCursor([], at(1000), idleNow);
  assert.equal(cursor, new Date(idleNow.getTime() - OVERLAP_MS).toISOString());
  assert.equal(
    Date.parse(newest.changedAt) > overlapSince(new Date(cursor)).getTime(),
    false,
    "the old message is outside the next poll window"
  );
});

test("overlap window starts OVERLAP_MS before the cursor", () => {
  assert.equal(overlapSince(new Date(T0)).getTime(), T0 - OVERLAP_MS);
  assert.equal(OVERLAP_MS, 5000);
});

test("latestChange of an empty list is the epoch cursor", () => {
  assert.equal(latestChange([]), EPOCH_CURSOR);
});
