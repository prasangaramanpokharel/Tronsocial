import { query } from "@/lib/db"
import { executePost } from "./execute"

export interface SchedulerResult {
  processed: number
  published: number
  failed: number
}

export async function runScheduler(): Promise<SchedulerResult> {
  await query(`
    UPDATE posts
    SET    status     = 'processing',
           updated_at = NOW()
    WHERE  status       = 'scheduled'
      AND  scheduled_at <= NOW()
  `)

  const rows = await query<{ id: string }>(`
    SELECT id
    FROM   posts
    WHERE  status = 'processing'
    ORDER  BY scheduled_at ASC
    LIMIT  100
  `)

  let published = 0
  let failed    = 0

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
