// Pure helpers for public signup: limits, client IP and the optional email-domain gate.
// No framework imports, so they can be unit tested with `npm run test:signup`.

type Env = Record<string, string | undefined>;

// Parse a positive integer; anything missing or not a positive integer falls back.
export function positiveInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined) return fallback;
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return fallback;
  const n = Number(text);
  return Number.isSafeInteger(n) && n > 0 ? n : fallback;
}

export function signupLimits(env: Env) {
  return {
    perIp: positiveInt(env.SIGNUP_RATE_PER_IP, 5),
    global: positiveInt(env.SIGNUP_RATE_GLOBAL, 100),
    perEmail: 3,
    windowMs: positiveInt(env.SIGNUP_RATE_WINDOW_MINUTES, 60) * 60_000,
  };
}

// Forwarding headers are only believed when the operator says a proxy overwrites them.
export function trustProxy(env: Env): boolean {
  return env.TRUST_PROXY?.trim().toLowerCase() === "true";
}

// Returns the client IP, or undefined when it cannot be trusted or is absent.
export function resolveClientIp(
  read: (name: string) => string | null | undefined,
  trust: boolean,
): string | undefined {
  if (!trust) return undefined;
  const forwarded = read("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded) return forwarded;
  return read("x-real-ip")?.trim() || undefined;
}

// Accepts "example.com", "@example.com" or "  @Example.com  "; returns undefined when empty.
export function normalizeAllowedDomain(raw: string | undefined): string | undefined {
  const domain = raw?.trim().replace(/^@+/, "").trim().toLowerCase();
  return domain ? domain : undefined;
}

export function isEmailInDomain(email: string, domain: string): boolean {
  const at = email.lastIndexOf("@");
  return at >= 0 && email.slice(at + 1).toLowerCase() === domain;
}
