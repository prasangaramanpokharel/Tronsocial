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

interface PostData {
  id: string
  external_id: string | null
  media_urls: string[]
  likes: number
  comments: number
  shares: number
  reach: number
  impressions: number
  published_at: string
  platform: string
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

function getContentType(mediaUrls: string[], platform?: string, fbType?: string): string {
  // Handle Facebook type field (video, photo, status, link, etc.)
  if (fbType === "video") return "video"
  if (fbType === "photo") return "image"
  
  if (platform === "tiktok" || platform === "youtube") return "video"
  if (Array.isArray(mediaUrls) && mediaUrls.length > 0) {
    if (mediaUrls.some((u) => VIDEO_EXT.test(u))) return "video"
    if (mediaUrls.some((u) => IMAGE_EXT.test(u))) return "image"
  }
  return "text"
}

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
  const cacheKey = `analytics:content-types:${payload.sub}:${range}:${platformFilter}:${accountId ?? "all"}`

  const result = await redisCache.cache(cacheKey, days <= 1 ? 30 : 300, async () => {
    // Fetch DB posts with external_id for live data matching
    const dbQueryParams: (string | number)[] = platformFilter !== "all" && accountId
      ? [payload.sub, days, platformFilter, accountId]
      : platformFilter !== "all" ? [payload.sub, days, platformFilter]
      : accountId ? [payload.sub, days, accountId]
      : [payload.sub, days]
    
    const dbPosts = await query<PostData>(
      `SELECT
          p.id, p.external_id, p.media_urls, p.published_at, p.platform,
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
          AND p.published_at >= CURRENT_DATE - ($2::int * INTERVAL '1 day')
          ${platformFilter !== "all" ? "AND p.platform = $3" : ""}
          ${accountId ? `AND $${platformFilter !== "all" ? "4" : "3"} = ANY(p.account_ids)` : ""}
        GROUP BY p.id, p.external_id, p.media_urls, p.published_at, p.platform`,
      dbQueryParams
    )

    const typeMap: Record<string, TypeBucket> = {
      video: { count: 0, likes: 0, comments: 0, shares: 0, reach: 0, impressions: 0 },
      image: { count: 0, likes: 0, comments: 0, shares: 0, reach: 0, impressions: 0 },
      text:  { count: 0, likes: 0, comments: 0, shares: 0, reach: 0, impressions: 0 },
    }

    // Fetch connected accounts for live data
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

    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000
    const livePostsByExternalId = new Map<string, {
      reactions: number; comments: number; shares: number; reach: number
      impressions: number; message: string; createdTime: string; fullPicture?: string; platform: string; type?: string
    }>()

    // Fetch live posts from all connected accounts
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
          livePostsByExternalId.set(p.externalId, {
            reactions: p.reactions,
            comments: p.comments,
            shares: p.shares,
            reach: p.reach,
            impressions: p.impressions,
            message: p.message,
            createdTime: p.createdTime,
            fullPicture: p.fullPicture,
            type: p.type,
            platform: acc.platform,
          })
        }
      } catch {}
    }))

    // Process DB posts and enrich with live data
    const processedPostIds = new Set<string>()
    for (const p of dbPosts) {
      processedPostIds.add(p.id)
      let likes = p.likes
      let comments = p.comments
      let shares = p.shares
      let reach = p.reach
      let impressions = p.impressions

      // Enrich with live data if DB stats are missing
      if (p.external_id && livePostsByExternalId.has(p.external_id)) {
        const liveData = livePostsByExternalId.get(p.external_id)!
        if (likes === 0 && liveData.reactions > 0) likes = liveData.reactions
        if (comments === 0 && liveData.comments > 0) comments = liveData.comments
        if (shares === 0 && liveData.shares > 0) shares = liveData.shares
        if (reach === 0 && liveData.reach > 0) reach = liveData.reach
        if (impressions === 0 && liveData.impressions > 0) impressions = liveData.impressions
      }

      const type = getContentType(p.media_urls || [], p.platform)
      const t = typeMap[type]
      t.count++
      t.likes      += likes
      t.comments   += comments
      t.shares     += shares
      t.reach      += reach
      t.impressions += impressions
    }

    // Add any live-only posts that aren't in DB
    for (const [externalId, livePost] of livePostsByExternalId) {
      const alreadyProcessed = dbPosts.some((p) => p.external_id === externalId)
      if (alreadyProcessed) continue

      const type = getContentType(livePost.fullPicture ? [livePost.fullPicture] : [], livePost.platform, livePost.type)
      const t = typeMap[type]
      t.count++
      t.likes      += livePost.reactions
      t.comments   += livePost.comments
      t.shares     += livePost.shares
      t.reach      += livePost.reach
      t.impressions += livePost.impressions
    }

    return { contentTypes: buildContentTypes(typeMap) }
  })

  return NextResponse.json(result)
}
