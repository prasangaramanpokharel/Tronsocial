import { query } from "@/lib/db"
import { executePost } from "./execute"

interface DuePost {
  id: string
}

export async function runScheduler(): Promise<{ processed: number; published: number; failed: number }> {
  const rows = await query<DuePost>(
    `SELECT id FROM posts
     WHERE status = 'scheduled' AND scheduled_at <= NOW()
     ORDER BY scheduled_at ASC
     LIMIT 100`
  )

  let published = 0
  let failed = 0

  for (const row of rows) {
    await query(`UPDATE posts SET status = 'processing', updated_at = NOW() WHERE id = $1 AND status = 'scheduled'`, [row.id])

    const result = await executePost(row.id)
    if (result.status === "published") {
      published++
    } else {
      failed++
    }
  }

  return { processed: rows.length, published, failed }
}
