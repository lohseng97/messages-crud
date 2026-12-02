// Pure validator for SESSION_SECRET. Kept free of "server-only" and Next imports so it can be
// used from instrumentation.ts (startup check), lib/session.ts (signing key) and tests.

export const SESSION_SECRET_EXAMPLE = "change-me-to-a-long-random-string";
export const SESSION_SECRET_MIN_LENGTH = 32;
export const SESSION_SECRET_MIN_DISTINCT_CHARS = 12;

const HOW_TO_FIX =
  "Set SESSION_SECRET in .env to a random value of at least 32 characters. " +
  "Generate one with: openssl rand -base64 32";

/** Returns the reason the secret is unusable, or null if it is acceptable. */
export function sessionSecretProblem(secret: string | undefined): string | null {
  if (!secret || secret.trim() === "") return "SESSION_SECRET is missing or empty.";
  if (secret === SESSION_SECRET_EXAMPLE) return "SESSION_SECRET is the placeholder value from .env.example.";
  if (secret.toLowerCase().includes("change-me")) return 'SESSION_SECRET contains the placeholder text "change-me".';
  if (secret.length < SESSION_SECRET_MIN_LENGTH)
    return `SESSION_SECRET is too short (${secret.length} characters; need at least ${SESSION_SECRET_MIN_LENGTH}).`;
  const distinct = new Set(secret).size;
  if (distinct < SESSION_SECRET_MIN_DISTINCT_CHARS)
    return `SESSION_SECRET is too predictable (only ${distinct} different characters; need at least ${SESSION_SECRET_MIN_DISTINCT_CHARS}).`;
  return null;
}

/** Throws with a fix hint unless the secret is strong enough. Returns the secret. */
export function assertSessionSecret(secret: string | undefined): string {
  const problem = sessionSecretProblem(secret);
  if (problem) throw new Error(`${problem} ${HOW_TO_FIX}`);
  return secret as string;
}
