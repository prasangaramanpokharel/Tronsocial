import { query } from "@/lib/db"
import { executePost } from "./execute"

export interface SchedulerResult {
  processed: number
  published: number
  failed: number
}

/**
 * Atomically claim all overdue scheduled posts and publish them.
 *
 * Flow:
 *   1. Flip status 'scheduled' → 'processing' for all due rows (atomic UPDATE).
 *   2. Fetch every row now in 'processing' state.
 *   3. Call executePost() for each — updates row to 'published' or 'failed'.
 *
 * Called every minute by the node-cron job in scripts/run-cron.ts, and also
 * available as a manual trigger via POST /api/v1/cron/run.
 */
export async function runScheduler(): Promise<SchedulerResult> {
  // Step 1 — atomically claim all due posts.
  await query(`
    UPDATE posts
    SET    status     = 'processing',
           updated_at = NOW()
    WHERE  status       = 'scheduled'
      AND  scheduled_at <= NOW()
  `)

  // Step 2 — fetch everything we just claimed.
  const rows = await query<{ id: string }>(`
    SELECT id
    FROM   posts
    WHERE  status = 'processing'
    ORDER  BY scheduled_at ASC
    LIMIT  100
  `)

  let published = 0
  let failed    = 0

  // Step 3 — publish each post via the platform adapter.
  for (const row of rows) {
    const result = await executePost(row.id)
    if (result.status === "published") {
      published++
    } else {
      failed++
    }
  }

  return { processed: rows.length, published, failed }
}

/**
 * Reset posts stuck in 'processing' for more than 10 minutes back to
 * 'scheduled' so they will be retried on the next cron tick.
 *
 * Guards against app crashes mid-publish leaving rows stranded.
 */
export async function resetStuckPosts(): Promise<number> {
  const rows = await query<{ id: string }>(`
    UPDATE posts
    SET    status     = 'scheduled',
           updated_at = NOW()
    WHERE  status     = 'processing'
      AND  updated_at < NOW() - INTERVAL '10 minutes'
    RETURNING id
  `)
  return rows.length
}

