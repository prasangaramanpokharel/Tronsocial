import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters"
import type { Platform } from "@/types/social"
import { redisCache } from "@/lib/upstash/upstash"

const VIDEO_EXT = /\.(mp4|mov|avi|webm|mkv|mpeg|3gp)/i
const IMAGE_EXT = /\.(jpg|jpeg|png|gif|webp)/i

interface TypeBucket {
  count: number; likes: number; comments: number; shares: number
  reach: number; impressions: number
}

function buildContentTypes(buckets: Record<string, TypeBucket>) {
  return Object.entries(buckets).map(([type, d]) => ({
    type,
    count: d.count,
    avgLikes:      d.count > 0 ? Math.round(d.likes      / d.count) : 0,
    avgComments:   d.count > 0 ? Math.round(d.comments   / d.count) : 0,
    avgShares:     d.count > 0 ? Math.round(d.shares     / d.count) : 0,
    avgEngagement: d.count > 0 ? Math.round((d.likes + d.comments + d.shares) / d.count) : 0,
    avgReach:      d.count > 0 ? Math.round(d.reach      / d.count) : 0,
    totalEngagement: d.likes + d.comments + d.shares,
  }))
}

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const range = searchParams.get("range") ?? "30d"
  const rawPlatform = searchParams.get("platform") ?? "all"
  const platformFilter = ["facebook", "instagram", "tiktok", "youtube"].includes(rawPlatform)
    ? rawPlatform
    : "all"
  const days = range === "1d" ? 1 : range === "7d" ? 7 : range === "90d" ? 90 : 30
  const cacheKey = `analytics:content-types:${payload.sub}:${range}:${platformFilter}`

  const result = await redisCache.cache(cacheKey, days <= 1 ? 30 : 300, async () => {
    const dbQueryParams: (string | number)[] = platformFilter !== "all"
      ? [payload.sub, days.toString(), platformFilter]
      : [payload.sub, days.toString()]
    const dbPosts = await query<{
      id: string; media_urls: string[]
      likes: number; comments: number; shares: number; reach: number; impressions: number
    }>(
      `SELECT
         p.id, p.media_urls,
         COALESCE(SUM(ps.likes), 0)::int       AS likes,
         COALESCE(SUM(ps.comments), 0)::int    AS comments,
         COALESCE(SUM(ps.shares), 0)::int      AS shares,
         COALESCE(SUM(ps.reach), 0)::int       AS reach,
         COALESCE(SUM(ps.impressions), 0)::int AS impressions
       FROM posts p
       LEFT JOIN post_stats ps ON ps.post_id = p.id
       WHERE p.user_id = $1
         AND p.status = 'published'
         AND p.published_at IS NOT NULL
         AND p.published_at >= NOW() - ($2 || ' days')::INTERVAL
         ${platformFilter !== "all" ? "AND p.platform = $3" : ""}
       GROUP BY p.id, p.media_urls`,
      dbQueryParams
    )

    const hasRealStats = dbPosts.some(
      (p) => p.likes > 0 || p.comments > 0 || p.shares > 0
    )

    const typeMap: Record<string, TypeBucket> = {
      video: { count: 0, likes: 0, comments: 0, shares: 0, reach: 0, impressions: 0 },
      image: { count: 0, likes: 0, comments: 0, shares: 0, reach: 0, impressions: 0 },
      text:  { count: 0, likes: 0, comments: 0, shares: 0, reach: 0, impressions: 0 },
    }

    if (dbPosts.length > 0 && hasRealStats) {
      for (const p of dbPosts) {
        const urls: string[] = Array.isArray(p.media_urls) ? p.media_urls : []
        let type = "text"
        if (urls.some((u) => VIDEO_EXT.test(u))) type = "video"
        else if (urls.length > 0) type = "image"
        const t = typeMap[type]
        t.count++
        t.likes      += p.likes
        t.comments   += p.comments
        t.shares     += p.shares
        t.reach      += p.reach
        t.impressions += p.impressions
      }
      return { contentTypes: buildContentTypes(typeMap) }
    }

    const accounts = await query<{
      account_id: string; platform: string; access_token: string; page_id: string | null
    }>(
      `SELECT account_id, platform, access_token, page_id
       FROM social_accounts
       WHERE user_id = $1 AND connection_status = 'connected'${platformFilter !== "all" ? " AND platform = $2" : ""}`,
      platformFilter !== "all" ? [payload.sub, platformFilter] : [payload.sub]
    )

    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000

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
        for (const p of posts) {
          if (new Date(p.createdTime).getTime() < cutoff) continue
          const urls: string[] = p.fullPicture ? [p.fullPicture] : []
          let type = "text"
          if (acc.platform === "tiktok" || acc.platform === "youtube") type = "video"
          else if (urls.some((u) => VIDEO_EXT.test(u))) type = "video"
          else if (urls.some((u) => IMAGE_EXT.test(u))) type = "image"
          const t = typeMap[type]
          t.count++
          t.likes      += p.reactions
          t.comments   += p.comments
          t.shares     += p.shares
          t.reach      += p.reach
          t.impressions += p.impressions
        }
      } catch {}
    }))

    return { contentTypes: buildContentTypes(typeMap) }
  })

  return NextResponse.json(result)
}
