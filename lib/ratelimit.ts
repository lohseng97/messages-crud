// Tiny in-memory limiter (per process). Swap for Redis/Upstash when running multiple instances.

type Entry = { hits: number[]; windowMs: number };

/** Hard cap on tracked keys, so a flood of distinct keys cannot grow memory without bound. */
const MAX_KEYS = 10_000;
/** Expired keys are swept at most this often. */
const SWEEP_EVERY_MS = 60_000;

// Map iteration order is recency order: every call deletes and re-inserts its key, so the first key
// is always the least recently used one.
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

  const entry = hits.get(key);
  if (!entry) {
    // New key at the cap: evict the least recently used key first.
    while (hits.size >= MAX_KEYS) {
      const lru = hits.keys().next().value;
      if (lru === undefined) break;
      hits.delete(lru);
    }
  }

  const recent = (entry?.hits ?? []).filter((t) => now - t < windowMs);
  const allowed = recent.length < max;
  if (allowed) recent.push(now);
  // Re-insert so this key becomes the most recently used, whether or not the request was allowed.
  hits.delete(key);
  hits.set(key, { hits: recent, windowMs });
  return allowed;
}

/** Test hooks: whether a key is currently tracked, and how many keys are tracked. */
export function isTracked(key: string) {
  return hits.has(key);
}

export function trackedKeyCount() {
  return hits.size;
}
