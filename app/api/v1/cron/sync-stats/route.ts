import { NextRequest, NextResponse } from "next/server"
import { query } from "@/lib/db"

const GRAPH_API_BASE = "https://graph.facebook.com/v18.0"

interface PublishedPost {
  id: string
  external_id: string
  platform: string
  account_id: string
  access_token: string
  page_id: string | null
}

async function syncFacebookPostStats(post: PublishedPost): Promise<void> {
  const fields = "likes.summary(true),comments.summary(true),shares,media_url,picture"
  const res = await fetch(
    `${GRAPH_API_BASE}/${post.external_id}?fields=${fields}&access_token=${post.access_token}`
  )
  const data = await res.json()
  if (data.error) throw new Error(data.error.message)

  const likes: number = data.likes?.summary?.total_count ?? 0
  const comments: number = data.comments?.summary?.total_count ?? 0
  const shares: number = data.shares?.count ?? 0
  const mediaUrl: string | null = data.media_url || data.picture || null
  let thumbnailUrl: string | null = null

  // Get detailed insights for post-level metrics
  const insightsRes = await fetch(
    `${GRAPH_API_BASE}/${post.external_id}/insights?metric=post_impressions,post_impressions_unique,post_video_views,reach,saved,total_interactions&access_token=${post.access_token}`
  )
  const insightsData = await insightsRes.json()
  let impressions = 0
  let reach = 0
  let views = 0
  let saved = 0
  let totalInteractions = 0

  if (!insightsData.error) {
    for (const item of insightsData.data || []) {
      const value: number = item.values?.[item.values.length - 1]?.value ?? item.value ?? 0
      if (item.name === "post_impressions") impressions = value
      if (item.name === "post_impressions_unique") reach = value
      if (item.name === "post_video_views") views = value
      if (item.name === "reach") reach = Math.max(reach, value)
      if (item.name === "saved") saved = value
      if (item.name === "total_interactions") totalInteractions = value
    }
  }

  await query(
    `INSERT INTO post_stats (post_id, account_id, platform, likes, comments, shares, reach, impressions, views, saved, total_interactions, media_url, thumbnail_url, external_id, fetched_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW())
     ON CONFLICT (post_id, account_id) DO UPDATE
       SET likes              = EXCLUDED.likes,
           comments           = EXCLUDED.comments,
           shares             = EXCLUDED.shares,
           reach              = EXCLUDED.reach,
           impressions        = EXCLUDED.impressions,
           views              = EXCLUDED.views,
           saved              = EXCLUDED.saved,
           total_interactions = EXCLUDED.total_interactions,
           media_url          = EXCLUDED.media_url,
           thumbnail_url      = EXCLUDED.thumbnail_url,
           external_id        = EXCLUDED.external_id,
           fetched_at         = NOW()`,
    [post.id, post.account_id, post.platform, likes, comments, shares, reach, impressions, views, saved, totalInteractions, mediaUrl, thumbnailUrl, post.external_id]
  )
}

async function syncInstagramPostStats(post: PublishedPost): Promise<void> {
  const res = await fetch(
    `${GRAPH_API_BASE}/${post.external_id}?fields=like_count,comments_count,media_url,thumbnail_url&access_token=${post.access_token}`
  )
  const data = await res.json()
  if (data.error) throw new Error(data.error.message)

  const likes: number = data.like_count ?? 0
  const comments: number = data.comments_count ?? 0
  const mediaUrl: string | null = data.media_url || null
  const thumbnailUrl: string | null = data.thumbnail_url || null

  const insightsRes = await fetch(
    `${GRAPH_API_BASE}/${post.external_id}/insights?metric=impressions,reach,video_views,saved,total_interactions&access_token=${post.access_token}`
  )
  const insightsData = await insightsRes.json()
  let impressions = 0
  let reach = 0
  let views = 0
  let saved = 0
  let totalInteractions = 0

  if (!insightsData.error) {
    for (const item of insightsData.data || []) {
      const value: number = item.values?.[item.values.length - 1]?.value ?? item.value ?? 0
      if (item.name === "impressions") impressions = value
      if (item.name === "reach") reach = value
      if (item.name === "video_views") views = value
      if (item.name === "saved") saved = value
      if (item.name === "total_interactions") totalInteractions = value
    }
  }

  await query(
    `INSERT INTO post_stats (post_id, account_id, platform, likes, comments, shares, reach, impressions, views, saved, total_interactions, media_url, thumbnail_url, external_id, fetched_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW())
     ON CONFLICT (post_id, account_id) DO UPDATE
       SET likes              = EXCLUDED.likes,
           comments           = EXCLUDED.comments,
           shares             = EXCLUDED.shares,
           reach              = EXCLUDED.reach,
           impressions        = EXCLUDED.impressions,
           views              = EXCLUDED.views,
           saved              = EXCLUDED.saved,
           total_interactions = EXCLUDED.total_interactions,
           media_url          = EXCLUDED.media_url,
           thumbnail_url      = EXCLUDED.thumbnail_url,
           external_id        = EXCLUDED.external_id,
           fetched_at         = NOW()`,
    [post.id, post.account_id, post.platform, likes, comments, 0, reach, impressions, views, saved, totalInteractions, mediaUrl, thumbnailUrl, post.external_id]
  )
}

async function syncTikTokPostStats(post: PublishedPost): Promise<void> {
  const fields = "id,like_count,comment_count,share_count,view_count"
  const videosRes = await fetch(
    `https://open.tiktokapis.com/v2/video/list/?fields=${fields}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${post.access_token}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({ max_count: 20 }),
    }
  )
  const videosData = await videosRes.json()
  if (videosData.error && videosData.error.code !== "ok") {
    throw new Error(videosData.error.message || "Failed to fetch TikTok videos")
  }

  const videos: Array<{ id: string; like_count?: number; comment_count?: number; share_count?: number; view_count?: number }> =
    videosData.data?.videos || []
  const video = videos.find((v) => v.id === post.external_id)
  if (!video) return

  const likes = video.like_count ?? 0
  const comments = video.comment_count ?? 0
  const shares = video.share_count ?? 0
  const views = video.view_count ?? 0

  await query(
    `INSERT INTO post_stats (post_id, account_id, platform, likes, comments, shares, reach, impressions, views, saved, total_interactions, media_url, thumbnail_url, external_id, fetched_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW())
     ON CONFLICT (post_id, account_id) DO UPDATE
       SET likes              = EXCLUDED.likes,
           comments           = EXCLUDED.comments,
           shares             = EXCLUDED.shares,
           reach              = EXCLUDED.reach,
           impressions        = EXCLUDED.impressions,
           views              = EXCLUDED.views,
           saved              = EXCLUDED.saved,
           total_interactions = EXCLUDED.total_interactions,
           media_url          = EXCLUDED.media_url,
           thumbnail_url      = EXCLUDED.thumbnail_url,
           external_id        = EXCLUDED.external_id,
           fetched_at         = NOW()`,
    [post.id, post.account_id, post.platform, likes, comments, shares, views, views, views, 0, 0, null, null, post.external_id]
  )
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

  const posts = await query<PublishedPost>(
    `SELECT p.id, p.external_id, p.platform,
            sa.account_id,
            sa.access_token,
            sa.page_id
     FROM posts p
     JOIN social_accounts sa
       ON sa.account_id = ANY(p.account_ids)
      AND sa.connection_status = 'connected'
     WHERE p.status = 'published'
       AND p.external_id IS NOT NULL
       AND p.platform IN ('facebook', 'instagram', 'tiktok', 'youtube')
       AND p.published_at >= NOW() - INTERVAL '90 days'
     ORDER BY p.published_at DESC
     LIMIT 200`
  )

  let synced = 0
  let failed = 0

  await Promise.all(
    posts.map(async (post) => {
      try {
        if (post.platform === "facebook") {
          await syncFacebookPostStats(post)
        } else if (post.platform === "instagram") {
          await syncInstagramPostStats(post)
        } else if (post.platform === "tiktok") {
          await syncTikTokPostStats(post)
        }
        synced++
      } catch {
        failed++
      }
    })
  )

  return NextResponse.json({ synced, failed, total: posts.length })
}

export async function GET(req: NextRequest) {
  return handle(req)
}

export async function POST(req: NextRequest) {
  return handle(req)
}
