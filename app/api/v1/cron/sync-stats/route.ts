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
  const fields = "likes.summary(true),comments.summary(true),shares"
  const res = await fetch(
    `${GRAPH_API_BASE}/${post.external_id}?fields=${fields}&access_token=${post.access_token}`
  )
  const data = await res.json()
  if (data.error) throw new Error(data.error.message)

  const likes: number = data.likes?.summary?.total_count ?? 0
  const comments: number = data.comments?.summary?.total_count ?? 0
  const shares: number = data.shares?.count ?? 0

  const insightsRes = await fetch(
    `${GRAPH_API_BASE}/${post.external_id}/insights?metric=post_impressions,post_reach&access_token=${post.access_token}`
  )
  const insightsData = await insightsRes.json()
  let impressions = 0
  let reach = 0

  if (!insightsData.error) {
    for (const item of insightsData.data || []) {
      const value: number = item.values?.[item.values.length - 1]?.value ?? 0
      if (item.name === "post_impressions") impressions = value
      if (item.name === "post_reach") reach = value
    }
  }

  await query(
    `INSERT INTO post_stats (post_id, account_id, platform, likes, comments, shares, reach, impressions, fetched_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
    [post.id, post.account_id, post.platform, likes, comments, shares, reach, impressions]
  )
}

async function syncInstagramPostStats(post: PublishedPost): Promise<void> {
  const res = await fetch(
    `${GRAPH_API_BASE}/${post.external_id}?fields=like_count,comments_count&access_token=${post.access_token}`
  )
  const data = await res.json()
  if (data.error) throw new Error(data.error.message)

  const likes: number = data.like_count ?? 0
  const comments: number = data.comments_count ?? 0

  const insightsRes = await fetch(
    `${GRAPH_API_BASE}/${post.external_id}/insights?metric=impressions,reach&access_token=${post.access_token}`
  )
  const insightsData = await insightsRes.json()
  let impressions = 0
  let reach = 0

  if (!insightsData.error) {
    for (const item of insightsData.data || []) {
      const value: number = item.values?.[item.values.length - 1]?.value ?? item.value ?? 0
      if (item.name === "impressions") impressions = value
      if (item.name === "reach") reach = value
    }
  }

  await query(
    `INSERT INTO post_stats (post_id, account_id, platform, likes, comments, shares, reach, impressions, fetched_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
    [post.id, post.account_id, post.platform, likes, comments, 0, reach, impressions]
  )
}

async function syncTikTokPostStats(post: PublishedPost): Promise<void> {
  // For TikTok, we can't get individual post stats via API easily
  // Instead, we'll use the overall account analytics and distribute proportionally
  // This is a simplified approach - in production you'd want more sophisticated tracking
  
  const TIKTOK_API_BASE = "https://open.tiktokapis.com/v1"
  
  const videosRes = await fetch(
    `${TIKTOK_API_BASE}/user/videos/?fields=id,like_count,comment_count,share_count,view_count&access_token=${post.access_token}`
  )
  const videosData = await videosRes.json()
  if (videosData.error) throw new Error(videosData.error_description || "Failed to fetch TikTok videos")

  const videos = videosData.data?.videos || []
  const video = videos.find((v: any) => v.id === post.external_id)
  
  if (video) {
    const likes: number = video.like_count ?? 0
    const comments: number = video.comment_count ?? 0
    const shares: number = video.share_count ?? 0
    const reach: number = video.view_count ?? 0
    const impressions: number = reach // TikTok doesn't distinguish between reach and impressions

    await query(
      `INSERT INTO post_stats (post_id, account_id, platform, likes, comments, shares, reach, impressions, fetched_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
      [post.id, post.account_id, post.platform, likes, comments, shares, reach, impressions]
    )
  }
}

export async function POST(req: NextRequest) {
  const secret = req.headers.get("x-cron-secret")
  if (!secret || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const posts = await query<PublishedPost>(
    `SELECT p.id, p.external_id, p.platform,
            UNNEST(p.account_ids) AS account_id,
            sa.access_token,
            sa.page_id
     FROM posts p
     JOIN social_accounts sa ON sa.account_id = ANY(p.account_ids)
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
