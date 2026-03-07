import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"

// GET /api/v1/analytics/content-types
// Groups published posts by media type (video, image, text-only)
// Returns avg engagement per type
export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const range = searchParams.get("range") ?? "30d"
  const days = range === "7d" ? 7 : range === "90d" ? 90 : 30

  const posts = await query<{
    id: string
    media_urls: string[]
    likes: number
    comments: number
    shares: number
    reach: number
    impressions: number
  }>(
    `SELECT
       p.id,
       p.media_urls,
       COALESCE(SUM(ps.likes), 0)::int AS likes,
       COALESCE(SUM(ps.comments), 0)::int AS comments,
       COALESCE(SUM(ps.shares), 0)::int AS shares,
       COALESCE(SUM(ps.reach), 0)::int AS reach,
       COALESCE(SUM(ps.impressions), 0)::int AS impressions
     FROM posts p
     LEFT JOIN post_stats ps ON ps.post_id = p.id
     WHERE p.user_id = $1
       AND p.status = 'published'
       AND p.published_at IS NOT NULL
       AND p.published_at >= NOW() - ($2 || ' days')::INTERVAL
     GROUP BY p.id, p.media_urls`,
    [payload.sub, days.toString()]
  )

  // Classify each post
  const VIDEO_EXT = /\.(mp4|mov|avi|webm|mkv|mpeg|3gp)/i
  const IMAGE_EXT = /\.(jpg|jpeg|png|gif|webp)/i

  const typeMap: Record<string, { count: number; likes: number; comments: number; shares: number; reach: number; impressions: number }> = {
    video: { count: 0, likes: 0, comments: 0, shares: 0, reach: 0, impressions: 0 },
    image: { count: 0, likes: 0, comments: 0, shares: 0, reach: 0, impressions: 0 },
    text: { count: 0, likes: 0, comments: 0, shares: 0, reach: 0, impressions: 0 },
  }

  for (const p of posts) {
    const urls: string[] = Array.isArray(p.media_urls) ? p.media_urls : []
    let type = "text"
    if (urls.some((u) => VIDEO_EXT.test(u))) type = "video"
    else if (urls.length > 0) type = "image"

    const t = typeMap[type]
    t.count++
    t.likes += p.likes
    t.comments += p.comments
    t.shares += p.shares
    t.reach += p.reach
    t.impressions += p.impressions
  }

  const contentTypes = Object.entries(typeMap).map(([type, d]) => ({
    type,
    count: d.count,
    avgLikes: d.count > 0 ? Math.round(d.likes / d.count) : 0,
    avgComments: d.count > 0 ? Math.round(d.comments / d.count) : 0,
    avgShares: d.count > 0 ? Math.round(d.shares / d.count) : 0,
    avgEngagement: d.count > 0 ? Math.round((d.likes + d.comments + d.shares) / d.count) : 0,
    avgReach: d.count > 0 ? Math.round(d.reach / d.count) : 0,
    totalEngagement: d.likes + d.comments + d.shares,
  }))

  return NextResponse.json({ contentTypes })
}
