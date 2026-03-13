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
}

interface AccountRow {
  account_id: string
  access_token: string
  page_id: string | null
}

interface ExecuteResult {
  postId: string
  status: "published" | "failed"
  externalId?: string
  error?: string
}

export async function executePost(postId: string): Promise<ExecuteResult> {
  const rows = await query<PostRow>(
    `SELECT id, user_id, platform, account_ids, content, media_urls, scheduled_at
     FROM posts WHERE id = $1`,
    [postId]
  )

  if (rows.length === 0) {
    return { postId, status: "failed", error: "Post not found" }
  }

  const row = rows[0]

  try {
    const accountIds: string[] = row.account_ids ?? []
    const errors: string[] = []
    let lastExternalId: string | undefined

    for (const accountId of accountIds) {
      const accounts = await query<AccountRow>(
        `SELECT account_id, access_token, page_id
         FROM social_accounts WHERE account_id = $1 AND user_id = $2`,
        [accountId, row.user_id]
      )
      if (accounts.length === 0) {
        const msg = `Account not found: ${accountId}`
        errors.push(msg)
        await query(
          `UPDATE posts SET error_message = $1, updated_at = NOW() WHERE id = $2`,
          [msg, postId]
        )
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
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        errors.push(msg)
        await query(
          `UPDATE posts SET error_message = $1, updated_at = NOW() WHERE id = $2`,
          [msg, postId]
        )
      }
    }

    if (errors.length > 0 && accountIds.length === errors.length) {
      throw new Error(errors.join("; "))
    }

    await query(
      `UPDATE posts SET status = 'published', external_id = $1, published_at = NOW(), updated_at = NOW() WHERE id = $2`,
      [lastExternalId ?? null, postId]
    )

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
    const message = err instanceof Error ? err.message : String(err)

    await query(
      `UPDATE posts SET status = 'failed', error_message = $1, updated_at = NOW() WHERE id = $2`,
      [message, postId]
    )

    return { postId, status: "failed", error: message }
  }
}
