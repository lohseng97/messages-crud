import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isEmailInDomain,
  normalizeAllowedDomain,
  positiveInt,
  resolveClientIp,
  signupLimits,
  trustProxy,
} from "./signup-guard";

function headers(map: Record<string, string>) {
  return (name: string) => map[name] ?? null;
}

test("positiveInt accepts positive integers and falls back otherwise", () => {
  assert.equal(positiveInt("7", 5), 7);
  assert.equal(positiveInt(" 12 ", 5), 12);
  assert.equal(positiveInt(undefined, 5), 5);
  assert.equal(positiveInt("", 5), 5);
  assert.equal(positiveInt("0", 5), 5);
  assert.equal(positiveInt("-3", 5), 5);
  assert.equal(positiveInt("2.5", 5), 5);
  assert.equal(positiveInt("ten", 5), 5);
  assert.equal(positiveInt("99999999999999999999", 5), 5);
});

test("signupLimits uses defaults and reads the env overrides", () => {
  assert.deepEqual(signupLimits({}), { perIp: 5, global: 100, perEmail: 3, windowMs: 60 * 60_000 });
  assert.deepEqual(
    signupLimits({ SIGNUP_RATE_PER_IP: "2", SIGNUP_RATE_GLOBAL: "50", SIGNUP_RATE_WINDOW_MINUTES: "15" }),
    { perIp: 2, global: 50, perEmail: 3, windowMs: 15 * 60_000 },
  );
  assert.equal(signupLimits({ SIGNUP_RATE_GLOBAL: "nope" }).global, 100);
  assert.equal(signupLimits({ SIGNUP_RATE_WINDOW_MINUTES: "0" }).windowMs, 60 * 60_000);
});

test("trustProxy is true only for the literal 'true'", () => {
  assert.equal(trustProxy({}), false);
  assert.equal(trustProxy({ TRUST_PROXY: "false" }), false);
  assert.equal(trustProxy({ TRUST_PROXY: "1" }), false);
  assert.equal(trustProxy({ TRUST_PROXY: " TRUE " }), true);
});

test("resolveClientIp ignores forwarding headers unless proxy is trusted", () => {
  const h = headers({ "x-forwarded-for": "203.0.113.5", "x-real-ip": "198.51.100.2" });
  assert.equal(resolveClientIp(h, false), undefined);
  assert.equal(resolveClientIp(headers({}), true), undefined);
});

test("resolveClientIp uses the first X-Forwarded-For entry, then X-Real-IP", () => {
  assert.equal(resolveClientIp(headers({ "x-forwarded-for": " 203.0.113.5 , 10.0.0.1" }), true), "203.0.113.5");
  assert.equal(resolveClientIp(headers({ "x-real-ip": " 198.51.100.2 " }), true), "198.51.100.2");
  assert.equal(
    resolveClientIp(headers({ "x-forwarded-for": "203.0.113.5", "x-real-ip": "198.51.100.2" }), true),
    "203.0.113.5",
  );
});

test("normalizeAllowedDomain strips a leading @ and whitespace, lowercases", () => {
  assert.equal(normalizeAllowedDomain("@acme.test"), "acme.test");
  assert.equal(normalizeAllowedDomain("  @Acme.Test  "), "acme.test");
  assert.equal(normalizeAllowedDomain("acme.test"), "acme.test");
  assert.equal(normalizeAllowedDomain("@"), undefined);
  assert.equal(normalizeAllowedDomain("   "), undefined);
  assert.equal(normalizeAllowedDomain(undefined), undefined);
});

test("isEmailInDomain matches the exact domain only", () => {
  assert.equal(isEmailInDomain("dan@acme.test", "acme.test"), true);
  assert.equal(isEmailInDomain("dan@ACME.test", "acme.test"), true);
  assert.equal(isEmailInDomain("carol@other.test", "acme.test"), false);
  assert.equal(isEmailInDomain("x@sub.acme.test", "acme.test"), false);
  assert.equal(isEmailInDomain("x@evilacme.test", "acme.test"), false);
  assert.equal(isEmailInDomain("no-at-sign", "acme.test"), false);
});
