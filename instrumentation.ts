// Runs once when the Node.js server starts, so a weak SESSION_SECRET stops the app at boot
// instead of on the first login. Next.js only logs errors thrown here and keeps serving
// (every request then fails with 500), so exit explicitly.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertSessionSecret } = await import("./lib/session-secret");
    try {
      assertSessionSecret(process.env.SESSION_SECRET);
    } catch (err) {
      console.error(`\n[startup] ${err instanceof Error ? err.message : String(err)}\n`);
      process.exit(1);
    }
  }
}
