/**
 * src/instrumentation.ts
 *
 * Next.js server boot hook. Starts the automatic sync clock (10:00 / 17:00
 * Europe/Berlin) exactly once per Node.js process. The scheduler itself is
 * idempotent, so a dev-server HMR re-evaluation cannot stack timers.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startScheduler } = await import('./lib/scheduler');
    startScheduler();
  }
}
