import { runScheduler } from "../services/cron/scheduler"

const INTERVAL_MS = 50_000

async function tick() {
  const now = new Date().toISOString()
  try {
    const result = await runScheduler()
    if (result.processed > 0) {
      console.log(`[cron ${now}] processed: ${result.processed}, published: ${result.published}, failed: ${result.failed}`)
    } else {
      console.log(`[cron ${now}] nothing due`)
    }
  } catch (err) {
    console.error(`[cron ${now}] error:`, err)
  }
}

async function main() {
  console.log(`[cron] Starting — checking every ${INTERVAL_MS / 1000}s. Press Ctrl+C to stop.`)
  await tick()
  setInterval(tick, INTERVAL_MS)
}

main()
