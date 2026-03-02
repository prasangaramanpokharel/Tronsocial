import { runScheduler } from "../services/cron/scheduler"
import pool from "../lib/db"

async function main() {
  console.log("[cron] Running scheduler...")
  const result = await runScheduler()
  console.log(`[cron] Done — processed: ${result.processed}, published: ${result.published}, failed: ${result.failed}`)
  await pool.end()
}

main().catch((err) => {
  console.error("[cron] Fatal error:", err)
  process.exit(1)
})
