import { NextRequest, NextResponse } from "next/server"
import { query } from "@/lib/db"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { AdapterFactory } from "@/services/api/adapters"
import type { Platform } from "@/types/social"
import { redisCache } from "@/lib/upstash/upstash"

interface SocialAccountRow {
  account_id: string
  platform: string
  access_token: string
  refresh_token: string | null
  page_id: string | null
  user_id: string
}

async function resolveYouTubeAccessToken(account: SocialAccountRow): Promise<string> {
  const clientId = process.env.YOUTUBE_CLIENT_ID || process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET
  if (!clientId || !clientSecret) {
    throw new Error("YouTube OAuth credentials not configured")
  }

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: account.access_token,
      grant_type: "refresh_token",
    }),
  })

  const data = await res.json()
  if (data.error) {
    throw new Error(`YouTube token refresh failed: ${data.error_description || data.error}`)
  }

  await query(
    `UPDATE social_accounts SET access_token = $1, last_synced_at = NOW() WHERE account_id = $2`,
    [data.access_token, account.account_id]
  )

  return data.access_token as string
}

async function resolveTikTokAccessToken(account: SocialAccountRow): Promise<string> {
  if (!account.refresh_token) return account.access_token
  const clientKey = process.env.NEXT_PUBLIC_TIKTOK_CLIENT_KEY
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET
  if (!clientKey || !clientSecret) return account.access_token
  const res = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: clientKey,
      client_secret: clientSecret,
      grant_type: "refresh_token",
      refresh_token: account.refresh_token,
    }).toString(),
  })
  const data = await res.json()
  if (data.error || !data.access_token) return account.access_token
  const newToken: string = data.access_token
  const newRefresh: string | null = data.refresh_token ?? account.refresh_token
  const expiresAt: Date | null = data.expires_in
    ? new Date(Date.now() + Number(data.expires_in) * 1000)
    : null
  await query(
    `UPDATE social_accounts SET access_token = $1, refresh_token = $2, token_expires_at = $3, last_synced_at = NOW() WHERE account_id = $4`,
    [newToken, newRefresh, expiresAt, account.account_id]
  )
  return newToken
}

async function syncAccountAnalytics(account: SocialAccountRow): Promise<void> {
  const effectiveToken =
    account.platform === "youtube"
      ? await resolveYouTubeAccessToken(account)
      : account.platform === "tiktok"
        ? await resolveTikTokAccessToken(account)
        : account.access_token

  const adapter = AdapterFactory.getAdapter(
    account.platform as Platform,
    effectiveToken,
    account.account_id,
    account.page_id ?? undefined
  )

  const endDate = new Date()
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - 90)

  const analytics = await adapter.getAnalytics({
    platform: account.platform as Platform,
    accountId: account.account_id,
    startDate,
    endDate,
  })

  let followersCount = 0
  try {
    const profile = await adapter.fetchProfile()
    followersCount = profile.followersCount || 0
  } catch {
    const stored = await query<{ followers_count: number }>(
      `SELECT followers_count FROM social_accounts WHERE account_id = $1`,
      [account.account_id]
    )
    followersCount = stored[0]?.followers_count ?? 0
  }

  await query(
    `INSERT INTO account_analytics (account_id, platform, date, followers_count, total_likes, total_comments, total_shares, total_reach, total_impressions, total_views, engagement_rate, fetched_at)
     VALUES ($1, $2, CURRENT_DATE, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
     ON CONFLICT (account_id, date) DO UPDATE SET
       followers_count = EXCLUDED.followers_count,
       total_likes = EXCLUDED.total_likes,
       total_comments = EXCLUDED.total_comments,
       total_shares = EXCLUDED.total_shares,
       total_reach = EXCLUDED.total_reach,
       total_impressions = EXCLUDED.total_impressions,
       total_views = EXCLUDED.total_views,
       engagement_rate = EXCLUDED.engagement_rate,
       fetched_at = NOW()`,
    [
      account.account_id,
      account.platform,
      followersCount,
      analytics.metrics.likes,
      analytics.metrics.comments,
      analytics.metrics.shares,
      analytics.metrics.reach,
      analytics.metrics.impressions,
      analytics.metrics.views ?? 0,
      analytics.metrics.engagement,
    ]
  )

  if (followersCount > 0) {
    await query(
      `UPDATE social_accounts SET followers_count = $1, last_synced_at = NOW() WHERE account_id = $2`,
      [followersCount, account.account_id]
    )
  }

  if (typeof adapter.fetchPagePosts === "function") {
    try {
      const pagePosts = await adapter.fetchPagePosts()
      for (const post of pagePosts) {
        if (!post.externalId) continue
        const rows = await query<{ id: string }>(
          `INSERT INTO posts
             (user_id, platform, account_ids, content, status, external_id, published_at, created_at, updated_at)
           VALUES ($1, $2, ARRAY[$3]::text[], $4, 'published', $5, $6, NOW(), NOW())
           ON CONFLICT (external_id) WHERE external_id IS NOT NULL
           DO UPDATE SET
             content      = EXCLUDED.content,
             published_at = EXCLUDED.published_at,
             updated_at   = NOW()
           RETURNING id`,
          [
            account.user_id,
            account.platform,
            account.account_id,
            post.message,
            post.externalId,
            new Date(post.createdTime),
          ]
        )

        const postId = rows[0]?.id
        if (!postId) continue

        await query(
          `INSERT INTO post_stats
             (post_id, account_id, platform, likes, comments, shares, reach, impressions, fetched_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
           ON CONFLICT (post_id, account_id) DO UPDATE SET
             likes       = EXCLUDED.likes,
             comments    = EXCLUDED.comments,
             shares      = EXCLUDED.shares,
             reach       = EXCLUDED.reach,
             impressions = EXCLUDED.impressions,
             fetched_at  = NOW()`,
          [
            postId,
            account.account_id,
            account.platform,
            post.reactions,
            post.comments,
            post.shares,
            post.reach,
            post.impressions,
          ]
        )
      }
    } catch {
    }
  }
}

export async function POST(req: NextRequest) {
  const token = getTokenFromRequest(req)
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const payload = await verifyToken(token)
  if (!payload) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const userId = payload.sub
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  let body: { accountId?: string } = {}
  try { body = await req.json() } catch {}

  const accounts = body.accountId
    ? await query<SocialAccountRow>(
        `SELECT account_id, platform, access_token, refresh_token, page_id, user_id
         FROM social_accounts
         WHERE user_id = $1 AND account_id = $2
           AND connection_status = 'connected'`,
        [userId, body.accountId]
      )
    : await query<SocialAccountRow>(
        `SELECT account_id, platform, access_token, refresh_token, page_id, user_id
         FROM social_accounts
         WHERE user_id = $1
           AND connection_status = 'connected'`,
        [userId]
      )

  let synced = 0
  let failed = 0
  const errors: string[] = []

  await Promise.all(
    accounts.map(async (account) => {
      try {
        await syncAccountAnalytics(account)
        synced++
      } catch (err) {
        failed++
        errors.push(
          `${account.platform}:${account.account_id} — ${err instanceof Error ? err.message : String(err)}`
        )
      }
    })
  )

  const platforms = Array.from(new Set(accounts.map((a) => a.platform)))
  const ranges = ["7d", "30d", "90d"]
  const platformKeys = ["all", ...platforms]
  const keysToDelete: string[] = [
    `accounts:${userId}`,
    ...ranges.flatMap((r) => platformKeys.map((p) => `analytics:${userId}:${r}:${p}`)),
    ...ranges.flatMap((r) => platformKeys.map((p) => `analytics:growth:${userId}:${r}:${p}`)),
    ...ranges.flatMap((r) => platformKeys.map((p) => `analytics:best-times:${userId}:${r}:${p}`)),
    ...ranges.flatMap((r) => platformKeys.map((p) => `analytics:content-types:${userId}:${r}:${p}`)),
  ]
  await Promise.all(keysToDelete.map((k) => redisCache.delete(k)))

  return NextResponse.json({
    synced,
    failed,
    total: accounts.length,
    ...(errors.length > 0 && { errors }),
  })
}
