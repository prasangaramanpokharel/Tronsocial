import cron from "node-cron"
import { runScheduler, resetStuckPosts } from "../services/cron/scheduler"

/**
 * Production-grade cron runner using node-cron.
 *
 * Jobs:
 *   - Every minute  : pick up and publish all due scheduled posts.
 *   - Every 10 min  : reset posts stuck in 'processing' (crash guard).
 *
 * Usage:
 *   npm run cron
 */

function timestamp(): string {
  return new Date().toISOString()
}

// ─── Job 1: publish due posts (every minute) ─────────────────────────────────
cron.schedule("* * * * *", async () => {
  const now = timestamp()
  try {
    const result = await runScheduler()
    if (result.processed > 0) {
      console.log(
        `[cron ${now}] published: ${result.published}  failed: ${result.failed}  total: ${result.processed}`
      )
    } else {
      console.log(`[cron ${now}] nothing due`)
    }
  } catch (err) {
    console.error(`[cron ${now}] scheduler error:`, err instanceof Error ? err.message : err)
  }
})

// ─── Job 2: reset stuck processing rows (every 10 minutes) ───────────────────
cron.schedule("*/10 * * * *", async () => {
  const now = timestamp()
  try {
    const reset = await resetStuckPosts()
    if (reset > 0) {
      console.log(`[cron ${now}] reset ${reset} stuck post(s) back to scheduled`)
    }
  } catch (err) {
    console.error(`[cron ${now}] reset error:`, err instanceof Error ? err.message : err)
  }
})

console.log("[cron] Scheduler started.")
console.log("[cron]   • publish due posts  — every minute")
console.log("[cron]   • reset stuck posts  — every 10 minutes")
console.log("[cron] Press Ctrl+C to stop.")

