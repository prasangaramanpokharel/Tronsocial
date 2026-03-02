import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"

function rangeToInterval(range: string): string {
  if (range === "30d") return "30 days"
  if (range === "90d") return "90 days"
  return "7 days"
}

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const range = searchParams.get("range") || "7d"
  const platformFilter = searchParams.get("platform") || "all"
  const interval = rangeToInterval(range)

  const platformWhere =
    platformFilter !== "all" ? `AND sa.platform = '${platformFilter}'` : ""

  const accountIds = await query<{ account_id: string }>(
    `SELECT account_id FROM social_accounts
     WHERE user_id = $1 AND connection_status = 'connected'
     ${platformFilter !== "all" ? `AND platform = '${platformFilter}'` : ""}`,
    [payload.sub]
  )

  const ids = accountIds.map((r) => r.account_id)

  const aggRows = await query<{
    total_likes: string
    total_comments: string
    total_shares: string
    total_reach: string
    total_impressions: string
    total_views: string
    followers_count: string
  }>(
    `SELECT
       COALESCE(SUM(latest.total_likes), 0) AS total_likes,
       COALESCE(SUM(latest.total_comments), 0) AS total_comments,
       COALESCE(SUM(latest.total_shares), 0) AS total_shares,
       COALESCE(SUM(latest.total_reach), 0) AS total_reach,
       COALESCE(SUM(latest.total_impressions), 0) AS total_impressions,
       COALESCE(SUM(latest.total_views), 0) AS total_views,
       COALESCE(SUM(latest.followers_count), 0) AS followers_count
     FROM (
       SELECT DISTINCT ON (account_id) account_id,
         total_likes, total_comments, total_shares, total_reach,
         total_impressions, total_views, followers_count
       FROM account_analytics
       WHERE account_id IN (
         SELECT sa.account_id FROM social_accounts sa
         WHERE sa.user_id = $1 AND sa.connection_status = 'connected'
         ${platformFilter !== "all" ? `AND sa.platform = '${platformFilter}'` : ""}
       )
       AND date >= CURRENT_DATE - INTERVAL '${interval}'
       ORDER BY account_id, date DESC
     ) latest`,
    [payload.sub]
  )

  const agg = aggRows[0]
  let totalFollowers = parseInt(agg?.followers_count ?? "0", 10)

  if (totalFollowers === 0) {
    const fallback = await query<{ followers_count: string }>(
      `SELECT COALESCE(SUM(followers_count), 0) AS followers_count
       FROM social_accounts
       WHERE user_id = $1 AND connection_status = 'connected'
       ${platformFilter !== "all" ? `AND platform = '${platformFilter}'` : ""}`,
      [payload.sub]
    )
    totalFollowers = parseInt(fallback[0]?.followers_count ?? "0", 10)
  }

  const metrics = {
    likes: parseInt(agg?.total_likes ?? "0", 10),
    comments: parseInt(agg?.total_comments ?? "0", 10),
    shares: parseInt(agg?.total_shares ?? "0", 10),
    reach: parseInt(agg?.total_reach ?? "0", 10),
    impressions: parseInt(agg?.total_impressions ?? "0", 10),
    followers: totalFollowers,
    views: parseInt(agg?.total_views ?? "0", 10),
    likesChange: 0,
    commentsChange: 0,
    sharesChange: 0,
    followersChange: 0,
  }

  const platformStatsRows = await query<{
    platform: string
    followers: string
    sa_followers: string
    total_likes: string
    total_comments: string
    total_shares: string
    total_reach: string
    total_views: string
  }>(
    `SELECT
        sa.platform,
        COALESCE(SUM(latest.followers_count), 0) AS followers,
        COALESCE(SUM(sa.followers_count), 0) AS sa_followers,
        COALESCE(SUM(latest.total_likes), 0) AS total_likes,
        COALESCE(SUM(latest.total_comments), 0) AS total_comments,
        COALESCE(SUM(latest.total_shares), 0) AS total_shares,
        COALESCE(SUM(latest.total_reach), 0) AS total_reach,
        COALESCE(SUM(latest.total_views), 0) AS total_views
      FROM social_accounts sa
      LEFT JOIN LATERAL (
        SELECT account_id, followers_count, total_likes, total_comments,
               total_shares, total_reach, total_views
        FROM account_analytics
        WHERE account_id = sa.account_id
          AND date >= CURRENT_DATE - INTERVAL '${interval}'
        ORDER BY date DESC
        LIMIT 1
      ) latest ON true
      WHERE sa.user_id = $1 AND sa.connection_status = 'connected'
      ${platformFilter !== "all" ? `AND sa.platform = '${platformFilter}'` : ""}
      GROUP BY sa.platform`,
    [payload.sub]
  )

  const platformStats = platformStatsRows.map((row) => {
    const analyticsFollowers = parseInt(row.followers, 10)
    const followers =
      analyticsFollowers > 0 ? analyticsFollowers : parseInt(row.sa_followers, 10)
    const totalInteractions =
      parseInt(row.total_likes, 10) +
      parseInt(row.total_comments, 10) +
      parseInt(row.total_shares, 10)
    const views = parseInt(row.total_views, 10)
    const reach = parseInt(row.total_reach, 10)
    const base = views > 0 ? views : reach
    const engagement =
      base > 0 ? Math.round((totalInteractions / base) * 100 * 10) / 10 : 0
    return {
      platform: row.platform,
      followers,
      engagement,
      reach,
      views,
    }
  })

  const topPostsRows = await query<{
    id: string
    content: string
    platform: string
    likes: string
    comments: string
    shares: string
    reach: string
  }>(
    `SELECT p.id, p.content, p.platform,
       COALESCE(SUM(ps.likes), 0) AS likes,
       COALESCE(SUM(ps.comments), 0) AS comments,
       COALESCE(SUM(ps.shares), 0) AS shares,
       COALESCE(SUM(ps.reach), 0) AS reach
     FROM posts p
     JOIN post_stats ps ON ps.post_id = p.id
     WHERE p.user_id = $1
       AND ps.fetched_at >= NOW() - INTERVAL '${interval}'
       ${platformFilter !== "all" ? `AND p.platform = '${platformFilter}'` : ""}
     GROUP BY p.id
     ORDER BY (SUM(ps.likes) + SUM(ps.comments) + SUM(ps.shares)) DESC
     LIMIT 10`,
    [payload.sub]
  )

  const topPosts = topPostsRows.map((row) => ({
    id: row.id,
    content: row.content,
    platform: row.platform,
    likes: parseInt(row.likes, 10),
    comments: parseInt(row.comments, 10),
    shares: parseInt(row.shares, 10),
    reach: parseInt(row.reach, 10),
  }))

  const trendsRows = await query<{
    date: string
    platform: string
    total_views: string
    total_likes: string
    total_comments: string
    total_shares: string
  }>(
    `SELECT
       aa.date::text AS date,
       sa.platform,
       COALESCE(SUM(aa.total_views), 0) AS total_views,
       COALESCE(SUM(aa.total_likes), 0) AS total_likes,
       COALESCE(SUM(aa.total_comments), 0) AS total_comments,
       COALESCE(SUM(aa.total_shares), 0) AS total_shares
     FROM account_analytics aa
     JOIN social_accounts sa ON sa.account_id = aa.account_id
     WHERE sa.user_id = $1
       AND aa.date >= CURRENT_DATE - INTERVAL '${interval}'
       ${platformFilter !== "all" ? `AND sa.platform = '${platformFilter}'` : ""}
     GROUP BY aa.date, sa.platform
     ORDER BY aa.date ASC`,
    [payload.sub]
  )

  const trendsMap: Record<string, Record<string, number>> = {}
  for (const row of trendsRows) {
    if (!trendsMap[row.date]) trendsMap[row.date] = {}
    const engagement =
      parseInt(row.total_likes, 10) +
      parseInt(row.total_comments, 10) +
      parseInt(row.total_shares, 10)
    const views = parseInt(row.total_views, 10)
    trendsMap[row.date][row.platform] = views > 0 ? views : engagement
  }

  const trends = Object.entries(trendsMap).map(([date, vals]) => ({
    date,
    facebook: vals.facebook || 0,
    instagram: vals.instagram || 0,
    tiktok: vals.tiktok || 0,
    youtube: vals.youtube || 0,
  }))

  return NextResponse.json({ metrics, platformStats, topPosts, trends })
}
