import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"

// GET /api/v1/analytics/best-times
// Returns top posting days/times by engagement from published posts
export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const range = searchParams.get("range") ?? "30d"
  const days = range === "7d" ? 7 : range === "90d" ? 90 : 30

  // Aggregate engagement by day-of-week and hour from published_at
  const rows = await query<{
    dow: number        // 0=Sun ... 6=Sat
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
     GROUP BY dow, hour
     ORDER BY avg_engagement DESC`,
    [payload.sub, days.toString()]
  )

  const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

  // Top 5 best time slots
  const bestTimes = rows.slice(0, 5).map((r) => ({
    day: DAY_NAMES[r.dow],
    dow: r.dow,
    hour: r.hour,
    timeLabel: formatHour(r.hour),
    postCount: r.post_count,
    avgEngagement: Math.round(r.avg_engagement),
    totalEngagement: r.total_engagement,
  }))

  // Best days overall (sum all hours per day)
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
    .sort((a, b) => b.avgEngagement - a.avgEngagement)
    .slice(0, 3)

  // Heatmap: 7x24 grid of avg engagement
  const heatmap: Array<{ dow: number; hour: number; value: number }> = rows.map((r) => ({
    dow: r.dow,
    hour: r.hour,
    value: Math.round(r.avg_engagement),
  }))

  return NextResponse.json({ bestTimes, bestDays, heatmap })
}

function formatHour(hour: number): string {
  if (hour === 0) return "12:00 AM"
  if (hour < 12) return `${hour}:00 AM`
  if (hour === 12) return "12:00 PM"
  return `${hour - 12}:00 PM`
}
