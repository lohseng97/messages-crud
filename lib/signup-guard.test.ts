import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isEmailInDomain,
  normalizeAllowedDomain,
  positiveInt,
  resolveClientIp,
  signupLimits,
  trustProxy,
  trustProxyHops,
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

test("trustProxyHops defaults to 1 and parses safely", () => {
  assert.equal(trustProxyHops({}), 1);
  assert.equal(trustProxyHops({ TRUST_PROXY_HOPS: "2" }), 2);
  assert.equal(trustProxyHops({ TRUST_PROXY_HOPS: "0" }), 1);
  assert.equal(trustProxyHops({ TRUST_PROXY_HOPS: "many" }), 1);
});

test("trust=false ignores every forwarding header", () => {
  const h = headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1", "x-real-ip": "198.51.100.2" });
  assert.equal(resolveClientIp(h, false, 1), undefined);
  assert.equal(resolveClientIp(h, false, 2), undefined);
  assert.equal(resolveClientIp(headers({}), true, 1), undefined);
});

test("one trusted proxy: the right-most X-Forwarded-For entry is the client", () => {
  // nginx-style: the client's own header is kept on the left, the proxy appends the real peer.
  const h = headers({ "x-forwarded-for": "198.51.100.77, 203.0.113.5" });
  assert.equal(resolveClientIp(h, true, 1), "203.0.113.5");
});

test("spoofed left-most entries are ignored", () => {
  const first = headers({ "x-forwarded-for": "1.1.1.1, 203.0.113.5" });
  const second = headers({ "x-forwarded-for": "2.2.2.2, 203.0.113.5" });
  assert.equal(resolveClientIp(first, true, 1), "203.0.113.5");
  assert.equal(resolveClientIp(second, true, 1), "203.0.113.5");
});

test("two trusted proxies: the second entry from the right is the client", () => {
  const h = headers({ "x-forwarded-for": "198.51.100.77, 203.0.113.5, 10.0.0.2" });
  assert.equal(resolveClientIp(h, true, 2), "203.0.113.5");
  // A spoofed entry further left does not change the result.
  const spoofed = headers({ "x-forwarded-for": "9.9.9.9, 198.51.100.77, 203.0.113.5, 10.0.0.2" });
  assert.equal(resolveClientIp(spoofed, true, 2), "203.0.113.5");
});

test("fewer X-Forwarded-For entries than hops gives undefined, not a guess", () => {
  assert.equal(resolveClientIp(headers({ "x-forwarded-for": "203.0.113.5" }), true, 2), undefined);
  // Even with X-Real-IP present: a present but short X-Forwarded-For does not fall back.
  const h = headers({ "x-forwarded-for": "203.0.113.5", "x-real-ip": "198.51.100.2" });
  assert.equal(resolveClientIp(h, true, 2), undefined);
});

test("X-Real-IP is used only when X-Forwarded-For is absent", () => {
  assert.equal(resolveClientIp(headers({ "x-real-ip": " 198.51.100.2 " }), true, 1), "198.51.100.2");
  assert.equal(resolveClientIp(headers({ "x-forwarded-for": "   ", "x-real-ip": "198.51.100.2" }), true, 1), "198.51.100.2");
  const both = headers({ "x-forwarded-for": "198.51.100.77, 203.0.113.5", "x-real-ip": "198.51.100.2" });
  assert.equal(resolveClientIp(both, true, 1), "203.0.113.5");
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
