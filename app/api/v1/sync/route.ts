import { NextRequest, NextResponse } from "next/server"
import { query } from "@/lib/db"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { AdapterFactory } from "@/services/api/adapters"

interface SocialAccountRow {
  account_id: string
  platform: string
  access_token: string
  page_id: string | null
}

async function resolveYouTubeAccessToken(account: SocialAccountRow): Promise<string> {
  const clientId = process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID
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
    `UPDATE social_accounts SET last_synced_at = NOW() WHERE account_id = $1`,
    [account.account_id]
  )

  return data.access_token as string
}

async function syncAccountAnalytics(account: SocialAccountRow): Promise<void> {
  const effectiveToken =
    account.platform === "youtube"
      ? await resolveYouTubeAccessToken(account)
      : account.access_token

  const adapter = AdapterFactory.getAdapter(
    account.platform as any,
    effectiveToken,
    account.account_id,
    account.page_id ?? undefined
  )

  const endDate = new Date()
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - 90)

  const analytics = await adapter.getAnalytics({
    platform: account.platform as any,
    accountId: account.account_id,
    startDate,
    endDate,
  })

  const profile = await adapter.fetchProfile()
  const followersCount = profile.followersCount || 0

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

  const accounts = await query<SocialAccountRow>(
    `SELECT account_id, platform, access_token, page_id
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

  return NextResponse.json({
    synced,
    failed,
    total: accounts.length,
    ...(errors.length > 0 && { errors }),
  })
}
