import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { rateLimit, isTracked, trackedKeyCount } from "./ratelimit";

// Fake clock. It only moves forward, because the limiter sweeps on a timer of its own.
let clock = 1_000_000_000_000;
mock.method(Date, "now", () => clock);

test("per-key enforcement: allows max hits in the window, then denies, per key", () => {
  const results = [1, 2, 3, 4].map(() => rateLimit("login:a", 3, 60_000));
  assert.deepEqual(results, [true, true, true, false]);
  assert.equal(rateLimit("login:b", 3, 60_000), true, "another key has its own budget");
});

test("hits leave the window and the key is allowed again", () => {
  assert.equal(rateLimit("window", 1, 1_000), true);
  assert.equal(rateLimit("window", 1, 1_000), false);
  clock += 1_001;
  assert.equal(rateLimit("window", 1, 1_000), true);
});

test("expired keys are swept once the sweep interval has passed", () => {
  clock += 120_000;
  assert.equal(rateLimit("stale", 1, 1_000), true);
  clock += 120_000; // stale is now expired and the sweep interval has elapsed
  assert.equal(rateLimit("fresh", 1, 1_000), true);
  assert.equal(isTracked("stale"), false, "expired key was swept");
  assert.equal(isTracked("fresh"), true);
});

test("a hot key survives a flood of 10,000+ distinct keys", () => {
  const hot = "login:hot@example.com";
  assert.equal(rateLimit(hot, 2, 3_600_000), true);
  assert.equal(rateLimit(hot, 2, 3_600_000), true);
  for (let i = 0; i < 12_000; i++) {
    rateLimit(`flood:${i}`, 5, 3_600_000);
    if (i % 500 === 0) rateLimit(hot, 2, 3_600_000); // the hot key is still in use during the flood
  }
  assert.ok(trackedKeyCount() <= 10_000, "tracked keys stay under the cap");
  assert.equal(isTracked(hot), true, "hot key was not evicted");
  assert.equal(rateLimit(hot, 2, 3_600_000), false, "hot key still remembers its two hits");
});

test("the oldest untouched key is the one evicted", () => {
  assert.equal(isTracked("flood:0"), false, "a cold flood key was evicted");
});
