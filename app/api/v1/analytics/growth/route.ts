import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { redisCache } from "@/lib/upstash/upstash"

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
  const cacheKey = `analytics:growth:${payload.sub}:${range}:${platformFilter}:${accountId ?? "all"}`

  const result = await redisCache.cache(cacheKey, days <= 1 ? 30 : 300, async () => {
    // Build query with consistent parameter numbering
    let paramIndex = 1
    const params: unknown[] = [payload.sub]
    let whereClause = `WHERE user_id = $${paramIndex++} AND connection_status = 'connected'`
    
    if (platformFilter !== "all") {
      whereClause += ` AND platform = $${paramIndex++}`
      params.push(platformFilter)
    }
    if (accountId) {
      whereClause += ` AND account_id = $${paramIndex++}`
      params.push(accountId)
    }
    
    const accounts = await query<{ account_id: string; platform: string }>(
      `SELECT account_id, platform FROM social_accounts ${whereClause}`,
      params
    )

    if (accounts.length === 0) return { growth: [], platforms: [] }

    const accountIds = accounts.map((a) => a.account_id)
    
    // Calculate date range on JavaScript side
    const startDate = new Date()
    startDate.setDate(startDate.getDate() - days)
    const startDateStr = startDate.toISOString().split('T')[0]

    const rows = await query<{ date: string; platform: string; followers: number }>(
      `SELECT
          aa.date::text AS date,
          sa.platform,
          SUM(aa.followers_count) AS followers
        FROM account_analytics aa
        JOIN social_accounts sa ON sa.account_id = aa.account_id
        WHERE aa.account_id = ANY($1::text[])
          AND aa.date >= $2::date
        GROUP BY aa.date, sa.platform
        ORDER BY aa.date ASC`,
      [accountIds, startDateStr]
    )

    const dateMap: Record<string, Record<string, number>> = {}
    for (const row of rows) {
      if (!dateMap[row.date]) dateMap[row.date] = {}
      dateMap[row.date][row.platform] = row.followers
    }

    const platforms = Array.from(new Set(accounts.map((a) => a.platform)))

    const sortedDates = Object.keys(dateMap).sort()
    const lastKnown: Record<string, number> = {}
    const growth = sortedDates.map((date) => {
      const row: Record<string, number | string> = { date }
      for (const p of platforms) {
        if (dateMap[date][p] !== undefined) {
          lastKnown[p] = dateMap[date][p]
        }
        row[p] = lastKnown[p] ?? 0
      }
      return row
    })

    if (growth.length === 0) {
      const today = new Date().toISOString().slice(0, 10)
      const currentFollowers = await query<{ platform: string; total: number }>(
        `SELECT platform, SUM(followers_count) AS total FROM social_accounts WHERE user_id = $1 GROUP BY platform`,
        [payload.sub]
      )
      const point: Record<string, number | string> = { date: today }
      for (const p of platforms) {
        const cf = currentFollowers.find((r) => r.platform === p)
        point[p] = cf ? Number(cf.total) : 0
      }
      return { growth: [point], platforms }
    }

    return { growth, platforms }
  })

  return NextResponse.json(result)
}
