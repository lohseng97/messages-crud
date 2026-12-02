// Tiny in-memory limiter (per process). Swap for Redis/Upstash when running multiple instances.

type Entry = { hits: number[]; windowMs: number };

/** Hard cap on tracked keys, so a flood of distinct keys cannot grow memory without bound. */
const MAX_KEYS = 10_000;
/** Expired keys are swept at most this often. */
const SWEEP_EVERY_MS = 60_000;

const hits = new Map<string, Entry>();
let lastSweep = 0;

/** Drops keys whose hits have all left their window. */
function sweep(now: number) {
  lastSweep = now;
  for (const [key, entry] of hits) {
    const newest = entry.hits[entry.hits.length - 1];
    if (newest === undefined || now - newest >= entry.windowMs) hits.delete(key);
  }
}

export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  if (now - lastSweep >= SWEEP_EVERY_MS) sweep(now);
  // Still over the cap after sweeping: evict the oldest-inserted keys. An evicted live key gets a fresh window.
  if (!hits.has(key)) {
    while (hits.size >= MAX_KEYS) {
      const oldest = hits.keys().next().value;
      if (oldest === undefined) break;
      hits.delete(oldest);
    }
  }

  const entry = hits.get(key) ?? { hits: [], windowMs };
  const recent = entry.hits.filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    entry.hits = recent;
    hits.set(key, entry);
    return false;
  }
  recent.push(now);
  hits.set(key, { hits: recent, windowMs });
  return true;
}
