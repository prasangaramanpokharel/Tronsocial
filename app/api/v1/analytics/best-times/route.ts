import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters"
import type { Platform } from "@/types/social"
import { redisCache } from "@/lib/upstash/upstash"

function formatHour(hour: number): string {
  if (hour === 0) return "12am"
  if (hour < 12) return `${hour}am`
  if (hour === 12) return "12pm"
  return `${hour - 12}pm`
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const range = searchParams.get("range") ?? "30d"
  const rawPlatform = searchParams.get("platform") ?? "all"
  const accountId = searchParams.get("account_id") ?? null
  const platformFilter = ["facebook", "instagram", "tiktok", "youtube"].includes(rawPlatform)
    ? rawPlatform
    : "all"
  const days = range === "1d" ? 1 : range === "7d" ? 7 : range === "14d" ? 14 : range === "28d" ? 28 : range === "90d" ? 90 : 30
  const cacheKey = `analytics:best-times:${payload.sub}:${range}:${platformFilter}:${accountId ?? "all"}`

  const result = await redisCache.cache(cacheKey, days <= 1 ? 30 : 300, async () => {
    const platformParam: (string | number)[] = platformFilter !== "all"
      ? [payload.sub, days.toString(), platformFilter]
      : [payload.sub, days.toString()]
    const rows = await query<{
      dow: number
      hour: number
      post_count: number
      total_engagement: number
      avg_engagement: number
    }>(
     `SELECT
           EXTRACT(DOW FROM p.published_at AT TIME ZONE 'UTC')::int AS dow,
           EXTRACT(HOUR FROM p.published_at AT TIME ZONE 'UTC')::int AS hour,
           COUNT(p.id)::int AS post_count,
           COALESCE(SUM(ps.likes + ps.comments + ps.shares), 0)::int AS total_engagement,
           COALESCE(AVG(ps.likes + ps.comments + ps.shares), 0)::float AS avg_engagement
         FROM posts p
         LEFT JOIN post_stats ps ON ps.post_id = p.id
         WHERE p.user_id = $1
           AND p.status = 'published'
           AND p.published_at IS NOT NULL
           AND p.published_at >= NOW() - ($2 || ' days')::INTERVAL
           ${platformFilter !== "all" ? "AND p.platform = $3" : ""}
           ${accountId ? `AND $${platformFilter !== "all" ? "4" : "3"} = ANY(p.account_ids)` : ""}
         GROUP BY dow, hour
         ORDER BY avg_engagement DESC`,
      platformFilter !== "all" && accountId ? [payload.sub, days.toString(), platformFilter, accountId] :
      platformFilter !== "all" ? [payload.sub, days.toString(), platformFilter] :
      accountId ? [payload.sub, days.toString(), accountId] :
      [payload.sub, days.toString()]
    )

    const hasRealEngagement = rows.some((r) => r.avg_engagement > 0)

    if (rows.length > 0 && hasRealEngagement) {
      const bestTimes = rows.slice(0, 5).map((r) => ({
        day: DAY_NAMES[r.dow],
        dow: r.dow,
        hour: r.hour,
        timeLabel: formatHour(r.hour),
        postCount: r.post_count,
        avgEngagement: Math.round(r.avg_engagement),
        totalEngagement: r.total_engagement,
      }))

      const dayAgg: Record<number, { total: number; count: number }> = {}
      for (const r of rows) {
        if (!dayAgg[r.dow]) dayAgg[r.dow] = { total: 0, count: 0 }
        dayAgg[r.dow].total += r.total_engagement
        dayAgg[r.dow].count += r.post_count
      }
      const bestDays = Object.entries(dayAgg)
        .map(([dow, d]) => ({
          day: DAY_NAMES[Number(dow)],
          dow: Number(dow),
          avgEngagement: d.count > 0 ? Math.round(d.total / d.count) : 0,
          postCount: d.count,
        }))
        .filter((d) => d.avgEngagement > 0)
        .sort((a, b) => b.avgEngagement - a.avgEngagement)

      const heatmap = rows.map((r) => ({
        dow: r.dow,
        hour: r.hour,
        value: Math.round(r.avg_engagement),
      }))

      return { bestTimes, bestDays, heatmap }
    }

    const accounts = await query<{
      account_id: string; platform: string; access_token: string; page_id: string | null
    }>(
      `SELECT account_id, platform, access_token, page_id
       FROM social_accounts
       WHERE user_id = $1 AND connection_status = 'connected'${platformFilter !== "all" ? " AND platform = $2" : ""}${accountId ? ` AND account_id = $${platformFilter !== "all" ? "3" : "2"}` : ""}`,
      platformFilter !== "all" && accountId ? [payload.sub, platformFilter, accountId] :
      platformFilter !== "all" ? [payload.sub, platformFilter] :
      accountId ? [payload.sub, accountId] :
      [payload.sub]
    )

    interface LivePost {
      externalId: string; message: string; createdTime: string
      reactions: number; comments: number; shares: number
      reach: number; impressions: number
    }

    const livePosts: LivePost[] = []
    await Promise.all(accounts.map(async (acc) => {
      try {
        const adapter = AdapterFactory.getAdapter(
          acc.platform as Platform,
          acc.access_token,
          acc.account_id,
          acc.page_id ?? undefined
        )
        if (typeof adapter.fetchPagePosts !== "function") return
        const posts = await adapter.fetchPagePosts()
        const cutoff = Date.now() - days * 24 * 60 * 60 * 1000
        for (const p of posts) {
          if (new Date(p.createdTime).getTime() >= cutoff) livePosts.push(p)
        }
      } catch {}
    }))

    if (livePosts.length === 0) {
      return { bestTimes: [], bestDays: [], heatmap: [] }
    }

    const hourMap: Record<string, { total: number; count: number; dow: number; hour: number }> = {}
    for (const p of livePosts) {
      const d = new Date(p.createdTime)
      const dow = d.getUTCDay()
      const hour = d.getUTCHours()
      const key = `${dow}-${hour}`
      if (!hourMap[key]) hourMap[key] = { total: 0, count: 0, dow, hour }
      const engagement = p.reactions + p.comments + p.shares
      hourMap[key].total += engagement
      hourMap[key].count++
    }

    const hourEntries = Object.values(hourMap)
      .map((e) => ({
        dow: e.dow,
        hour: e.hour,
        timeLabel: formatHour(e.hour),
        day: DAY_NAMES[e.dow],
        postCount: e.count,
        avgEngagement: e.count > 0 ? Math.round(e.total / e.count) : 0,
        totalEngagement: e.total,
      }))
      .sort((a, b) => b.avgEngagement - a.avgEngagement)

    const bestTimes = hourEntries.slice(0, 5)

    const dayAgg2: Record<number, { total: number; count: number }> = {}
    for (const e of hourEntries) {
      if (!dayAgg2[e.dow]) dayAgg2[e.dow] = { total: 0, count: 0 }
      dayAgg2[e.dow].total += e.totalEngagement
      dayAgg2[e.dow].count += e.postCount
    }
    const bestDays = Object.entries(dayAgg2)
      .map(([dow, d]) => ({
        day: DAY_NAMES[Number(dow)],
        dow: Number(dow),
        avgEngagement: d.count > 0 ? Math.round(d.total / d.count) : 0,
        postCount: d.count,
      }))
      .filter((d) => d.avgEngagement > 0)
      .sort((a, b) => b.avgEngagement - a.avgEngagement)

    const heatmap = hourEntries.map((e) => ({ dow: e.dow, hour: e.hour, value: e.avgEngagement }))

    return { bestTimes, bestDays, heatmap }
  })

  return NextResponse.json(result)
}
