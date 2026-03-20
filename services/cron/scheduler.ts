import { query } from "@/lib/db"
import { executePost } from "./execute"
import { AdapterFactory } from "@/services/api/adapters/adapterFactory"
import type { Platform, PostData } from "@/types/social"

// Import QStash integration
import { scheduleUpcomingPostsWithQStash, qstashHealthCheck } from "./Qstash/Qstash"

export interface SchedulerResult {
  processed: number
  published: number
  failed: number
  qstashFallback?: {
    scheduled: number
    failed: number
  }
}

export async function runScheduler(): Promise<SchedulerResult> {
  console.log("🕐 Starting scheduler run...")
  
  // Main Vercel cron execution (every minute)
  const rows = await query<{ id: string }>(`
    UPDATE posts
    SET    status     = 'processing',
           updated_at = NOW()
    WHERE  id IN (
      SELECT id FROM posts
      WHERE  status       = 'scheduled'
        AND  scheduled_at <= NOW()
      ORDER  BY scheduled_at ASC
      LIMIT  100
      FOR UPDATE SKIP LOCKED
    )
    RETURNING id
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

  console.log(`📊 Vercel cron: ${rows.length} processed, ${published} published, ${failed} failed`)

  // QStash fallback for precise scheduling (only if QStash is configured)
  let qstashFallback: { scheduled: number; failed: number } | undefined
  
  try {
    const healthCheck = await qstashHealthCheck()
    if (healthCheck.configured && healthCheck.connected) {
      console.log("🚀 Running QStash fallback for precise scheduling...")
      const qstashResult = await scheduleUpcomingPostsWithQStash()
      qstashFallback = {
        scheduled: qstashResult.scheduled,
        failed: qstashResult.failed
      }
      console.log(`📊 QStash fallback: ${qstashResult.scheduled} scheduled, ${qstashResult.failed} failed`)
    } else if (healthCheck.configured) {
      console.warn("⚠️ QStash configured but not connected:", healthCheck.error)
    }
  } catch (error) {
    console.error("❌ QStash fallback error:", error)
    qstashFallback = { scheduled: 0, failed: 1 }
  }

  const result: SchedulerResult = { 
    processed: rows.length, 
    published, 
    failed,
    ...(qstashFallback && { qstashFallback })
  }

  console.log("✅ Scheduler run completed:", result)
  
  return result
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

interface RecurringRow {
  id: string
  user_id: string
  platform: Platform
  account_ids: string[]
  content: string
  tags: string[]
  media_urls: string[]
  media_source: string
  frequency: "daily" | "weekly" | "monthly"
  interval_value: number
}

interface AccountRow {
  account_id: string
  access_token: string
  page_id: string | null
}

export async function runRecurringPosts(): Promise<SchedulerResult> {
  const rows = await query<RecurringRow>(`
    SELECT id, user_id, platform, account_ids, content, tags, media_urls, media_source,
           frequency, interval_value
    FROM   recurring_posts
    WHERE  is_active    = TRUE
      AND  next_run_at <= NOW()
      AND  (end_at IS NULL OR end_at > NOW())
    ORDER  BY next_run_at ASC
    LIMIT  50
    FOR UPDATE SKIP LOCKED
  `)

  let published = 0
  let failed    = 0

  for (const row of rows) {
    try {
      const accountIds: string[] = row.account_ids ?? []
      const errors: string[] = []

      for (const accountId of accountIds) {
        const accounts = await query<AccountRow>(
          `SELECT account_id, access_token, page_id FROM social_accounts WHERE account_id = $1`,
          [accountId]
        )
        if (accounts.length === 0) {
          errors.push(`Account not found: ${accountId}`)
          continue
        }

        const account = accounts[0]
        const adapter = AdapterFactory.getAdapter(
          row.platform,
          account.access_token,
          account.account_id,
          account.page_id ?? undefined
        )

        const postData: PostData = {
          platform: row.platform,
          accountIds: [accountId],
          content: row.content,
          mediaUrls: row.media_urls ?? [],
          status: "published",
          createdAt: new Date(),
          updatedAt: new Date(),
        }

        await adapter.schedulePost(postData)
      }

      if (errors.length > 0 && accountIds.length === errors.length) {
        throw new Error(errors.join("; "))
      }

      // Use parameterized interval to avoid interpolation of user-supplied values.
      // PostgreSQL supports: NOW() + ($1 * INTERVAL '1 day') etc.
      const intervalUnit = row.frequency === "daily"
        ? "day"
        : row.frequency === "weekly"
          ? "week"
          : "month"

      await query(
        `UPDATE recurring_posts SET next_run_at = NOW() + ($1 * ('1 ' || $2)::INTERVAL), updated_at = NOW() WHERE id = $3`,
        [row.interval_value, intervalUnit, row.id]
      )

      published++
    } catch {
      failed++
    }
  }

  return { processed: rows.length, published, failed }
}

interface EvergreenRow {
  eq_id: string
  user_id: string
  platform: Platform
  account_ids: string[]
  content: string
  media_urls: string[]
  media_source: string
}

export async function runEvergreenQueue(): Promise<SchedulerResult> {
  const rows = await query<EvergreenRow>(`
    SELECT eq.id AS eq_id, eq.user_id,
           p.platform, p.account_ids, p.content, p.media_urls, p.media_source
    FROM   evergreen_queue eq
    JOIN   posts p ON p.id = eq.post_id
    WHERE  eq.is_active = TRUE
      AND  (eq.last_recycled_at IS NULL OR eq.last_recycled_at < NOW() - INTERVAL '7 days')
    ORDER  BY eq.last_recycled_at ASC NULLS FIRST
    LIMIT  20
    FOR UPDATE OF eq SKIP LOCKED
  `)

  let published = 0
  let failed    = 0

  for (const row of rows) {
    try {
      const accountIds: string[] = row.account_ids ?? []
      const errors: string[] = []

      for (const accountId of accountIds) {
        const accounts = await query<AccountRow>(
          `SELECT account_id, access_token, page_id FROM social_accounts WHERE account_id = $1`,
          [accountId]
        )
        if (accounts.length === 0) {
          errors.push(`Account not found: ${accountId}`)
          continue
        }

        const account = accounts[0]
        const adapter = AdapterFactory.getAdapter(
          row.platform,
          account.access_token,
          account.account_id,
          account.page_id ?? undefined
        )

        const postData: PostData = {
          platform: row.platform,
          accountIds: [accountId],
          content: row.content,
          mediaUrls: row.media_urls ?? [],
          status: "published",
          createdAt: new Date(),
          updatedAt: new Date(),
        }

        await adapter.schedulePost(postData)
      }

      if (errors.length > 0 && accountIds.length === errors.length) {
        throw new Error(errors.join("; "))
      }

      await query(
        `UPDATE evergreen_queue SET last_recycled_at = NOW(), recycle_count = recycle_count + 1 WHERE id = $1`,
        [row.eq_id]
      )

      published++
    } catch {
      failed++
    }
  }

  return { processed: rows.length, published, failed }
}
