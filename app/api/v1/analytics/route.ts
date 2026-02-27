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

  const platformWhere = platformFilter !== "all" ? `AND ps.platform = '${platformFilter}'` : ""

  const metricsRows = await query<{
    likes: string
    comments: string
    shares: string
    reach: string
    impressions: string
  }>(
    `SELECT
       COALESCE(SUM(ps.likes), 0) AS likes,
       COALESCE(SUM(ps.comments), 0) AS comments,
       COALESCE(SUM(ps.shares), 0) AS shares,
       COALESCE(SUM(ps.reach), 0) AS reach,
       COALESCE(SUM(ps.impressions), 0) AS impressions
     FROM post_stats ps
     JOIN posts p ON ps.post_id = p.id
     WHERE p.user_id = $1
       AND ps.fetched_at >= NOW() - INTERVAL '${interval}'
       ${platformWhere}`,
    [payload.sub]
  )

  const prevMetricsRows = await query<{
    likes: string
    comments: string
    shares: string
    reach: string
    impressions: string
  }>(
    `SELECT
       COALESCE(SUM(ps.likes), 0) AS likes,
       COALESCE(SUM(ps.comments), 0) AS comments,
       COALESCE(SUM(ps.shares), 0) AS shares,
       COALESCE(SUM(ps.reach), 0) AS reach,
       COALESCE(SUM(ps.impressions), 0) AS impressions
     FROM post_stats ps
     JOIN posts p ON ps.post_id = p.id
     WHERE p.user_id = $1
       AND ps.fetched_at >= NOW() - INTERVAL '${interval}' * 2
       AND ps.fetched_at < NOW() - INTERVAL '${interval}'
       ${platformWhere}`,
    [payload.sub]
  )

  const followersRows = await query<{ followers_count: string }>(
    `SELECT COALESCE(SUM(aa.followers_count), 0) AS followers_count
     FROM account_analytics aa
     WHERE aa.account_id IN (
       SELECT sa.account_id FROM social_accounts sa WHERE sa.user_id = $1 AND sa.connection_status = 'connected'
       ${platformFilter !== "all" ? `AND sa.platform = '${platformFilter}'` : ""}
     )
       AND aa.date >= CURRENT_DATE - INTERVAL '${interval}'
     ORDER BY aa.date DESC
     LIMIT 1`,
    [payload.sub]
  )

  const cur = metricsRows[0]
  const prev = prevMetricsRows[0]

  function pctChange(c: string, p: string): number {
    const cv = parseInt(c, 10)
    const pv = parseInt(p, 10)
    if (pv === 0) return cv > 0 ? 100 : 0
    return Math.round(((cv - pv) / pv) * 100 * 10) / 10
  }

  const metrics = {
    likes: parseInt(cur.likes, 10),
    comments: parseInt(cur.comments, 10),
    shares: parseInt(cur.shares, 10),
    reach: parseInt(cur.reach, 10),
    impressions: parseInt(cur.impressions, 10),
    followers: parseInt(followersRows[0]?.followers_count ?? "0", 10),
    likesChange: pctChange(cur.likes, prev.likes),
    commentsChange: pctChange(cur.comments, prev.comments),
    sharesChange: pctChange(cur.shares, prev.shares),
    followersChange: 0,
  }

  const platformStatsRows = await query<{
    platform: string
    followers: string
    total_likes: string
    total_comments: string
    total_shares: string
    total_reach: string
  }>(
    `SELECT
        sa.platform,
        COALESCE(AVG(aa.followers_count), 0) AS followers,
        COALESCE(SUM(aa.total_likes), 0) AS total_likes,
        COALESCE(SUM(aa.total_comments), 0) AS total_comments,
        COALESCE(SUM(aa.total_shares), 0) AS total_shares,
        COALESCE(SUM(aa.total_reach), 0) AS total_reach
      FROM social_accounts sa
      LEFT JOIN account_analytics aa ON aa.account_id = sa.account_id
        AND aa.date >= CURRENT_DATE - INTERVAL '${interval}'
      WHERE sa.user_id = $1 AND sa.connection_status = 'connected'
      GROUP BY sa.platform`,
    [payload.sub]
  )

  const platformStats = platformStatsRows.map((row) => {
    const totalInteractions = parseInt(row.total_likes, 10) + parseInt(row.total_comments, 10) + parseInt(row.total_shares, 10)
    const reach = parseInt(row.total_reach, 10)
    const engagement = reach > 0 ? Math.round((totalInteractions / reach) * 100 * 10) / 10 : 0
    return {
      platform: row.platform,
      followers: parseInt(row.followers, 10),
      engagement,
      reach,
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

  const trendsRows = await query<{ date: string; platform: string; total: string }>(
    `SELECT
       DATE(ps.fetched_at) AS date,
       p.platform,
       COALESCE(SUM(ps.likes + ps.comments + ps.shares), 0) AS total
     FROM post_stats ps
     JOIN posts p ON ps.post_id = p.id
     WHERE p.user_id = $1
       AND ps.fetched_at >= NOW() - INTERVAL '${interval}'
     GROUP BY DATE(ps.fetched_at), p.platform
     ORDER BY date ASC`,
    [payload.sub]
  )

  const trendsMap: Record<string, Record<string, number>> = {}
  for (const row of trendsRows) {
    if (!trendsMap[row.date]) trendsMap[row.date] = {}
    trendsMap[row.date][row.platform] = parseInt(row.total, 10)
  }
  const trends = Object.entries(trendsMap).map(([date, vals]) => ({
    date,
    facebook: vals.facebook || 0,
    instagram: vals.instagram || 0,
    tiktok: vals.tiktok || 0,
    whatsapp: vals.whatsapp || 0,
  }))

  return NextResponse.json({ metrics, platformStats, topPosts, trends })
}
