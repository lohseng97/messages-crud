// Run with: npm run test:session-secret
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { SESSION_SECRET_EXAMPLE, assertSessionSecret, sessionSecretProblem } from "./session-secret";

const STRONG = "k8Zq2mWbV7xR4tLh9sNcY1pFdG6jAeUo";

test("rejects missing and empty secrets", () => {
  assert.notEqual(sessionSecretProblem(undefined), null);
  assert.notEqual(sessionSecretProblem(""), null);
  assert.notEqual(sessionSecretProblem("   "), null);
  assert.throws(() => assertSessionSecret(undefined), /openssl rand -base64 32/);
});

test("rejects secrets shorter than 32 characters", () => {
  assert.notEqual(sessionSecretProblem("x".repeat(31)), null);
  assert.match(sessionSecretProblem("short-secret-1234") ?? "", /too short/);
});

test("rejects the exact .env.example value", () => {
  assert.equal(SESSION_SECRET_EXAMPLE, "change-me-to-a-long-random-string");
  assert.match(sessionSecretProblem(SESSION_SECRET_EXAMPLE) ?? "", /placeholder/);
});

test("rejects any value containing change-me, case-insensitively", () => {
  for (const s of [
    "CHANGE-ME" + STRONG,
    STRONG + "Change-Me",
    "prefix_change-me_" + STRONG,
  ]) {
    assert.notEqual(sessionSecretProblem(s), null, s);
  }
});

test("rejects 32+ characters with too little variety", () => {
  assert.match(sessionSecretProblem("a".repeat(32)) ?? "", /predictable/);
  assert.match(sessionSecretProblem("passwordpasswordpasswordpassword") ?? "", /predictable/);
  assert.match(sessionSecretProblem("abc".repeat(12)) ?? "", /predictable/);
  assert.throws(() => assertSessionSecret("a".repeat(32)), /openssl rand -base64 32/);
});

test("accepts a strong 32+ character secret", () => {
  assert.equal(sessionSecretProblem(STRONG), null);
  assert.equal(assertSessionSecret(STRONG), STRONG);
});

test("accepts a 44-character base64 value", () => {
  // openssl rand -base64 32 always yields 44 characters
  assert.equal(sessionSecretProblem("q1W2e3R4t5Y6u7I8o9P0aSdFgHjKlZxCvBnM+/=ab"), null);
});

test("accepts every real openssl rand -base64 32 output", () => {
  for (let i = 0; i < 50; i++) {
    const out = execFileSync("openssl", ["rand", "-base64", "32"]).toString().trim();
    assert.equal(sessionSecretProblem(out), null, `rejected: ${out}`);
  }
});
