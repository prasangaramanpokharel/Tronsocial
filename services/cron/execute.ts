import { query } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters/adapterFactory"
import { Platform, PostData } from "@/types/social"

interface PostRow {
  id: string
  user_id: string
  platform: Platform
  account_ids: string[]
  content: string
  media_urls: string[] | null
  scheduled_at: Date
  status: string
  published_at: Date | null
}

interface AccountRow {
  account_id: string
  access_token_encrypted: string | null
  access_token: string | null
  page_id: string | null
}

interface ExecuteResult {
  postId: string
  status: "published" | "failed" | "duplicate"
  externalId?: string
  error?: string
}

/**
 * Execute post publication with idempotency
 * Prevents duplicate posts if cron job retries
 * 
 * @param postId - The post to publish
 * @param idempotencyKey - Unique identifier for this execution (e.g., QStash message ID)
 */
export async function executePost(postId: string, idempotencyKey?: string): Promise<ExecuteResult> {
  // IDEMPOTENCY: Check if already published
  const rows = await query<PostRow>(
    `SELECT id, user_id, platform, account_ids, content, media_urls, scheduled_at, status, published_at
     FROM posts WHERE id = $1`,
    [postId]
  )

  if (rows.length === 0) {
    return { postId, status: "failed", error: "Post not found" }
  }

  const row = rows[0]

  // IDEMPOTENCY: If already published, return duplicate (don't republish)
  if (row.status === 'published' && row.published_at) {
    return { postId, status: "duplicate", error: "Post already published" }
  }

  try {
    // DATA INTEGRITY: Start transaction
    const transactionStart = await query('BEGIN ISOLATION LEVEL SERIALIZABLE')

    const accountIds: string[] = row.account_ids ?? []
    const errors: string[] = []
    let lastExternalId: string | undefined
    let publishedCount = 0

    for (const accountId of accountIds) {
      const accounts = await query<AccountRow>(
        `SELECT account_id, access_token_encrypted, access_token, page_id
         FROM social_accounts WHERE account_id = $1 AND user_id = $2`,
        [accountId, row.user_id]
      )
      if (accounts.length === 0) {
        const msg = `Account not found: ${accountId}`
        errors.push(msg)
        continue
      }

      const account = accounts[0]

      // Use encrypted token if available, fallback to plaintext
      const accessToken = account.access_token_encrypted || account.access_token
      if (!accessToken) {
        const msg = `No access token for account: ${accountId}`
        errors.push(msg)
        continue
      }

      const adapter = AdapterFactory.getAdapter(
        row.platform,
        accessToken,
        account.account_id,
        account.page_id ?? undefined
      )

      const postData: PostData = {
        id: row.id,
        platform: row.platform,
        accountIds: [accountId],
        content: row.content,
        mediaUrls: row.media_urls ?? [],
        scheduledAt: row.scheduled_at,
        status: "published",
        createdAt: new Date(),
        updatedAt: new Date(),
      }

      try {
        const response = await adapter.schedulePost(postData)
        lastExternalId = response.externalId
        publishedCount++
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        errors.push(msg)
      }
    }

    // DATA INTEGRITY: Fail if all accounts failed
    if (publishedCount === 0 && accountIds.length > 0) {
      await query('ROLLBACK')
      throw new Error(errors.join("; "))
    }

    // DATA INTEGRITY: Update post status and store error details atomically
    await query(
      `UPDATE posts 
       SET status = $1, external_id = $2, published_at = NOW(), updated_at = NOW(), 
           error_message = CASE WHEN $3::text[] IS NOT NULL THEN array_to_string($3, '; ') ELSE NULL END
       WHERE id = $4`,
      ['published', lastExternalId ?? null, errors.length > 0 ? errors : null, postId]
    )

    // DATA INTEGRITY: Commit transaction
    await query('COMMIT')

    // Trigger analytics sync (best-effort, errors ignored)
    const appUrl = process.env.NEXT_PUBLIC_APP_URL
    const cronSecret = process.env.CRON_SECRET
    if (appUrl && cronSecret) {
      const cronHeaders = { "x-cron-secret": cronSecret }
      fetch(`${appUrl}/api/v1/cron/sync-stats`, { method: "POST", headers: cronHeaders })
        .then(() => fetch(`${appUrl}/api/v1/cron/sync-analytics`, { method: "POST", headers: cronHeaders }))
        .catch(() => undefined)
    }

    return { postId, status: "published", externalId: lastExternalId }
  } catch (err) {
    // ROLLBACK on error
    try {
      await query('ROLLBACK')
    } catch (rollbackError) {
      console.error("Rollback failed:", rollbackError)
    }

    const message = err instanceof Error ? err.message : String(err)

    await query(
      `UPDATE posts SET status = 'failed', error_message = $1, updated_at = NOW() WHERE id = $2`,
      [message, postId]
    )

    return { postId, status: "failed", error: message }
  }
}
