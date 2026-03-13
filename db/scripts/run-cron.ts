import cron from "node-cron"
import { runScheduler, resetStuckPosts } from "../../services/cron/scheduler"

function timestamp(): string {
  return new Date().toISOString()
}

cron.schedule("* * * * *", async () => {
  const now = timestamp()
  try {
    const result = await runScheduler()
    if (result.processed > 0) {
      process.stdout.write(
        `[cron ${now}] published: ${result.published}  failed: ${result.failed}  total: ${result.processed}\n`
      )
    } else {
      process.stdout.write(`[cron ${now}] nothing due\n`)
    }
  } catch (err) {
    process.stderr.write(`[cron ${now}] scheduler error: ${err instanceof Error ? err.message : err}\n`)
  }
})

cron.schedule("*/10 * * * *", async () => {
  const now = timestamp()
  try {
    const reset = await resetStuckPosts()
    if (reset > 0) {
      process.stdout.write(`[cron ${now}] reset ${reset} stuck post(s) back to scheduled\n`)
    }
  } catch (err) {
    process.stderr.write(`[cron ${now}] reset error: ${err instanceof Error ? err.message : err}\n`)
  }
})

process.stdout.write("[cron] Scheduler started.\n")
process.stdout.write("[cron]   • publish due posts  — every minute\n")
process.stdout.write("[cron]   • reset stuck posts  — every 10 minutes\n")
process.stdout.write("[cron] Press Ctrl+C to stop.\n")
