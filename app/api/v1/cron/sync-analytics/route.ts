import { NextRequest, NextResponse } from "next/server"
import { query } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters"

interface AccountAnalytics {
  account_id: string
  platform: string
  access_token: string
  page_id: string | null
}

async function syncAccountAnalytics(account: AccountAnalytics): Promise<void> {
  const adapter = AdapterFactory.getAdapter(
    account.platform as any,
    account.access_token,
    account.account_id,
    account.page_id ?? undefined
  )

  // Get analytics for the last 30 days
  const endDate = new Date()
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - 30)

  try {
    const analytics = await adapter.getAnalytics({
      platform: account.platform as any,
      accountId: account.account_id,
      startDate,
      endDate,
    })

    // Get followers count from profile
    const profile = await adapter.fetchProfile()
    const followersCount = profile.followersCount || 0

    // Store account-level analytics
    await query(
      `INSERT INTO account_analytics (account_id, platform, date, followers_count, total_likes, total_comments, total_shares, total_reach, total_impressions, engagement_rate, fetched_at)
       VALUES ($1, $2, CURRENT_DATE, $3, $4, $5, $6, $7, $8, $9, NOW())
       ON CONFLICT (account_id, date) DO UPDATE SET
         followers_count = EXCLUDED.followers_count,
         total_likes = EXCLUDED.total_likes,
         total_comments = EXCLUDED.total_comments,
         total_shares = EXCLUDED.total_shares,
         total_reach = EXCLUDED.total_reach,
         total_impressions = EXCLUDED.total_impressions,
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
        analytics.metrics.engagement,
      ]
    )
  } catch (error) {
    console.warn(`Failed to sync analytics for ${account.platform} account ${account.account_id}:`, error)
    // Continue with other accounts
  }
}

export async function POST(req: NextRequest) {
  const secret = req.headers.get("x-cron-secret")
  if (!secret || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const accounts = await query<AccountAnalytics>(
    `SELECT account_id, platform, access_token, page_id
     FROM social_accounts
     WHERE connection_status = 'connected'
       AND platform IN ('facebook', 'instagram', 'tiktok')`
  )

  let synced = 0
  let failed = 0

  await Promise.all(
    accounts.map(async (account) => {
      try {
        await syncAccountAnalytics(account)
        synced++
      } catch {
        failed++
      }
    })
  )

  return NextResponse.json({ synced, failed, total: accounts.length })
}