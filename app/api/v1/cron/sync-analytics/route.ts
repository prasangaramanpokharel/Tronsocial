import { NextRequest, NextResponse } from "next/server"
import { query } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters"
import type { Platform } from "@/types/social"

interface AccountRow {
  account_id: string
  platform: string
  access_token: string
  page_id: string | null
}

async function resolveToken(account: AccountRow): Promise<string> {
  if (account.platform !== "youtube") return account.access_token

  const clientId = process.env.YOUTUBE_CLIENT_ID || process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET
  if (!clientId || !clientSecret) throw new Error("YouTube credentials not configured")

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
  if (data.error) throw new Error(data.error_description ?? data.error)

  await query(
    `UPDATE social_accounts SET access_token = $1, last_synced_at = NOW() WHERE account_id = $2`,
    [data.access_token, account.account_id]
  )
  return data.access_token as string
}

async function syncAccount(account: AccountRow): Promise<void> {
  const token = await resolveToken(account)

  const adapter = AdapterFactory.getAdapter(
    account.platform as Platform,
    token,
    account.account_id,
    account.page_id ?? undefined
  )

  const endDate = new Date()
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - 30)

  const analytics = await adapter.getAnalytics({
    platform: account.platform as Platform,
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

  if (followersCount > 0) {
    await query(
      `UPDATE social_accounts SET 
        followers_count = $1, 
        website = $2,
        category = $3,
        verification_status = $4,
        media_count = $5,
        fan_count = $6,
        phone = $7,
        location_street = $8,
        location_city = $9,
        location_zip = $10,
        location_country = $11,
        last_synced_at = NOW() 
      WHERE account_id = $12`,
      [
        followersCount,
        profile.website || null,
        profile.category || null,
        profile.verificationStatus || null,
        profile.mediaCount || null,
        profile.fanCount || null,
        profile.phone || null,
        profile.locationStreet || null,
        profile.locationCity || null,
        profile.locationZip || null,
        profile.locationCountry || null,
        account.account_id,
      ]
    )
  }
}

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  const auth = req.headers.get("authorization")
  if (auth === `Bearer ${secret}`) return true
  const h = req.headers.get("x-cron-secret")
  return h === secret
}

async function handle(req: NextRequest): Promise<NextResponse> {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const accounts = await query<AccountRow>(
    `SELECT account_id, platform, access_token, page_id
     FROM social_accounts
     WHERE connection_status = 'connected'
       AND platform IN ('facebook', 'instagram', 'tiktok', 'youtube')`
  )

  let synced = 0
  let failed = 0

  await Promise.all(
    accounts.map(async (account) => {
      try {
         await syncAccount(account)
         synced++
       } catch (err) {
         failed++
       }
    })
  )

  return NextResponse.json({ synced, failed, total: accounts.length })
}

export async function GET(req: NextRequest) {
  return handle(req)
}

export async function POST(req: NextRequest) {
  return handle(req)
}
