// Pure message-feed logic. No "server-only" and no Prisma, so the client components and node:test can import it.

export type MessageDTO = {
  id: string;
  senderId: string;
  senderName: string;
  body: string;
  hasImage: boolean;
  createdAt: string;
  unsent: boolean;
  /** Latest of createdAt and unsentAt: the message's last visible change. */
  changedAt: string;
};

/** Cursor to use when there is no change to anchor on yet. */
export const EPOCH_CURSOR = new Date(0).toISOString();

/**
 * Poll overlap. A poll asks for changes since (cursor - OVERLAP_MS). A message whose timestamp was
 * assigned a little before it committed, or in the same millisecond as the cursor, is therefore still
 * returned. The client merges by id, so re-sent messages are harmless.
 */
export const OVERLAP_MS = 5_000;

/** The last visible change of a stored message: its unsend time if that is later, else its creation time. */
export function lastChangeAt(m: { createdAt: Date; unsentAt: Date | null }): Date {
  return m.unsentAt && m.unsentAt > m.createdAt ? m.unsentAt : m.createdAt;
}

/** Start of the poll window for a cursor. */
export function overlapSince(after: Date): Date {
  return new Date(after.getTime() - OVERLAP_MS);
}

/** Newest changedAt in the list, or EPOCH_CURSOR when the list is empty. */
export function latestChange(messages: MessageDTO[]): string {
  return messages.reduce((max, m) => (m.changedAt > max ? m.changedAt : max), EPOCH_CURSOR);
}

/** Keeps the later of two ISO cursors, so a cursor never moves backwards. */
export function laterCursor(a: string, b: string): string {
  return b > a ? b : a;
}

/**
 * Cursor for the next poll: the newest change seen, but never before `after` and never before
 * now - OVERLAP_MS. Taking only the newest change would be wrong: it always sits inside the window,
 * so an idle poll would keep returning it. Anchoring on server time lets an idle conversation drop
 * out of the window within about 2 x OVERLAP_MS.
 */
export function nextCursor(messages: MessageDTO[], after: string, now: Date): string {
  const floor = new Date(now.getTime() - OVERLAP_MS).toISOString();
  return laterCursor(laterCursor(latestChange(messages), after), floor);
}

export function sameMessage(a: MessageDTO, b: MessageDTO): boolean {
  return (
    a.id === b.id &&
    a.senderId === b.senderId &&
    a.senderName === b.senderName &&
    a.body === b.body &&
    a.hasImage === b.hasImage &&
    a.createdAt === b.createdAt &&
    a.unsent === b.unsent &&
    a.changedAt === b.changedAt
  );
}

function byCreatedThenId(a: MessageDTO, b: MessageDTO): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Upserts incoming messages by id and keeps the list ordered by createdAt. Returns `prev` itself when
 * nothing was added or changed, so callers can skip a state update.
 * An unknown message created before `floor` (the start of the loaded window) is dropped.
 */
export function mergeMessages(
  prev: MessageDTO[],
  incoming: MessageDTO[],
  floor: string = prev[0]?.createdAt ?? EPOCH_CURSOR
): MessageDTO[] {
  const byId = new Map(prev.map((m) => [m.id, m] as const));
  let changed = false;
  for (const m of incoming) {
    const old = byId.get(m.id);
    if (!old && m.createdAt < floor) continue;
    if (old && sameMessage(old, m)) continue;
    byId.set(m.id, m);
    changed = true;
  }
  if (!changed) return prev;
  return [...byId.values()].sort(byCreatedThenId);
}
