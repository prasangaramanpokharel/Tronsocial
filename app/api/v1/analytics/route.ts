import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters"
import type { Platform } from "@/types/social"
import { redisCache } from "@/lib/upstash/upstash"
import { createHmac } from "crypto"

async function refreshYouTubeToken(refreshToken: string): Promise<string | null> {
  const clientId = process.env.YOUTUBE_CLIENT_ID || process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET
  if (!clientId || !clientSecret) return null
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  })
  const data = await res.json()
  return data.error ? null : (data.access_token as string)
}

const RANGE_DAYS_MAP: Record<string, number> = {
  "1d":  1,
  "7d":  7,
  "14d": 14,
  "28d": 28,
  "30d": 30,
  "90d": 90,
}

function rangeToDays(range: string): number {
  return RANGE_DAYS_MAP[range] ?? RANGE_DAYS_MAP["7d"]
}

const VALID_PLATFORMS = ["all", "facebook", "instagram", "tiktok", "youtube"] as const
type PlatformFilter = (typeof VALID_PLATFORMS)[number]

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const range = searchParams.get("range") || "7d"
  const rawPlatform = searchParams.get("platform") || "all"
  const accountId = searchParams.get("account_id") || null
  const platformFilter: PlatformFilter = (VALID_PLATFORMS as readonly string[]).includes(rawPlatform)
    ? (rawPlatform as PlatformFilter)
    : "all"
  const days = rangeToDays(range)
  // Shorter TTL for tighter ranges so live data stays accurate; 1d gets 30s for near-real-time
  const cacheTtl = days <= 1 ? 30 : days <= 7 ? 60 : days <= 30 ? 120 : 300
  const cacheKey = `analytics:${payload.sub}:${range}:${platformFilter}:${accountId || "all"}`

  const result = await redisCache.cache(cacheKey, cacheTtl, async () => {
  const platformClause = platformFilter !== "all" ? `AND sa.platform = $2` : ""
  const accountClause = accountId ? `AND sa.account_id = $${platformFilter !== "all" ? 3 : 2}` : ""
  const platformParam = platformFilter !== "all" ? [payload.sub, platformFilter] : [payload.sub]
  const accountParam = accountId ? [payload.sub, platformFilter !== "all" ? platformFilter : null, accountId].filter((x) => x !== null) : platformParam
  // Parameterised day counts — avoids INTERVAL string interpolation in queries
  // Platform filter uses $2, account filter uses $3, so days starts at $3 or $4 depending on filters
  const baseParamCount = 1
  let paramIndex = baseParamCount + 1
  const platformParamIndex = platformFilter !== "all" ? paramIndex : null
  if (platformFilter !== "all") paramIndex++
  const accountParamIndex = accountId ? paramIndex : null
  if (accountId) paramIndex++
  const daysParamIndex = paramIndex
  
  const daysParam = accountId 
    ? [payload.sub, ...(platformFilter !== "all" ? [platformFilter] : []), accountId, days]
    : (platformFilter !== "all" ? [payload.sub, platformFilter, days] : [payload.sub, days])
  const daysPlaceholder = `$${daysParamIndex}`
  
  // Previous period needs two day values: days*2 (far boundary) and days (near boundary)
  const prevDaysParam = accountId
    ? [payload.sub, ...(platformFilter !== "all" ? [platformFilter] : []), accountId, days * 2, days]
    : (platformFilter !== "all" ? [payload.sub, platformFilter, days * 2, days] : [payload.sub, days * 2, days])
  const prevDaysPlaceholderFar  = `$${daysParamIndex}`
  const prevDaysPlaceholderNear = `$${daysParamIndex + 1}`
  
  const trendsDaysParam = accountId
    ? [payload.sub, ...(platformFilter !== "all" ? [platformFilter] : []), accountId, days]
    : (platformFilter !== "all" ? [payload.sub, platformFilter, days] : [payload.sub, days])
  const trendsDaysPlaceholder = `$${daysParamIndex}`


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
         ${platformClause}
         ${accountClause}
       )
       AND date >= CURRENT_DATE - (${daysPlaceholder}::int * INTERVAL '1 day')
       ORDER BY account_id, date DESC
     ) latest`,
    daysParam
  )

  const agg = aggRows[0]
  let totalFollowers = parseInt(agg?.followers_count ?? "0", 10)

  if (totalFollowers === 0) {
    const fallback = await query<{ followers_count: string }>(
      `SELECT COALESCE(SUM(followers_count), 0) AS followers_count
       FROM social_accounts
       WHERE user_id = $1 AND connection_status = 'connected'
       ${platformFilter !== "all" ? `AND platform = $2` : ""}
       ${accountId ? `AND account_id = $${platformFilter !== "all" ? 3 : 2}` : ""}`,
      accountId
        ? [payload.sub, ...(platformFilter !== "all" ? [platformFilter] : []), accountId]
        : (platformFilter !== "all" ? [payload.sub, platformFilter] : [payload.sub])
    )
    totalFollowers = parseInt(fallback[0]?.followers_count ?? "0", 10)
  }

  const prevAggRows = await query<{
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
         ${platformClause}
         ${accountClause}
       )
       AND date >= CURRENT_DATE - (${prevDaysPlaceholderFar}::int * INTERVAL '1 day')
       AND date < CURRENT_DATE - (${prevDaysPlaceholderNear}::int * INTERVAL '1 day')
       ORDER BY account_id, date DESC
     ) latest`,
    prevDaysParam
  )
  const prevAgg = prevAggRows[0]

  function changePct(curr: number, prev: number): number {
    if (prev === 0) return 0
    return Math.round(((curr - prev) / prev) * 100)
  }

  const currLikes = parseInt(agg?.total_likes ?? "0", 10)
  const currComments = parseInt(agg?.total_comments ?? "0", 10)
  const currShares = parseInt(agg?.total_shares ?? "0", 10)
  const prevFollowers = parseInt(prevAgg?.followers_count ?? "0", 10)

  // Initialize page analytics before metrics - will be populated in account loop
  const livePageAnalyticsByPlatform: Record<string, { reach: number; impressions: number; views: number; mediaViews: number; mediaViewsUnique: number; followers: number }> = {}

  const metrics = {
    likes: currLikes,
    comments: currComments,
    shares: currShares,
    reach: parseInt(agg?.total_reach ?? "0", 10),
    impressions: parseInt(agg?.total_impressions ?? "0", 10),
    followers: totalFollowers,
    views: parseInt(agg?.total_views ?? "0", 10),
    mediaViews: 0, // Will be updated after collecting from Facebook
    mediaViewsUnique: 0, // Will be updated after collecting from Facebook
    // Engagement rate per docs section 6: (likes + comments + shares) / followers × 100
    engagementRate: totalFollowers > 0 
      ? Math.round(((currLikes + currComments + currShares) / totalFollowers) * 100 * 10) / 10 
      : 0,
    likesChange: changePct(currLikes, parseInt(prevAgg?.total_likes ?? "0", 10)),
    commentsChange: changePct(currComments, parseInt(prevAgg?.total_comments ?? "0", 10)),
    sharesChange: changePct(currShares, parseInt(prevAgg?.total_shares ?? "0", 10)),
    followersChange: changePct(totalFollowers, prevFollowers),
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
          AND date >= CURRENT_DATE - (${daysPlaceholder}::int * INTERVAL '1 day')
        ORDER BY date DESC
        LIMIT 1
      ) latest ON true
      WHERE sa.user_id = $1 AND sa.connection_status = 'connected'
      ${platformFilter !== "all" ? `AND sa.platform = $2` : ""}
      ${accountId ? `AND sa.account_id = $${platformFilter !== "all" ? 3 : 2}` : ""}
      GROUP BY sa.platform`,
    daysParam
  )

  const platformStats = platformStatsRows.map((row) => {
    const analyticsFollowers = parseInt(row.followers, 10)
    const followers = analyticsFollowers > 0 ? analyticsFollowers : parseInt(row.sa_followers, 10)
    const totalInteractions =
      parseInt(row.total_likes, 10) + parseInt(row.total_comments, 10) + parseInt(row.total_shares, 10)
    const views = parseInt(row.total_views, 10)
    const reach = parseInt(row.total_reach, 10)
    const base = views > 0 ? views : reach > 0 ? reach : followers
    const engagement = base > 0 ? Math.round((totalInteractions / base) * 100 * 10) / 10 : 0
    return { platform: row.platform, followers, engagement, reach, views }
  })

     const allPostsRows = await query<{
        id: string
        content: string
        platform: string
        external_id: string | null
        published_at: string | null
        created_at: string
        media_urls: string[]
        likes: string
        comments: string
        shares: string
        reach: string
        impressions: string
        views: string
        saved: string
        total_interactions: string
      }>(
        `SELECT p.id, p.content, p.platform, p.external_id,
           p.published_at, p.created_at, p.media_urls,
           COALESCE(SUM(ps.likes), 0)               AS likes,
           COALESCE(SUM(ps.comments), 0)            AS comments,
           COALESCE(SUM(ps.shares), 0)              AS shares,
           COALESCE(SUM(ps.reach), 0)               AS reach,
           COALESCE(SUM(ps.impressions), 0)         AS impressions,
           COALESCE(SUM(ps.views), 0)               AS views,
           COALESCE(SUM(ps.saved), 0)               AS saved,
           COALESCE(SUM(ps.total_interactions), 0)  AS total_interactions
         FROM posts p
         LEFT JOIN post_stats ps ON ps.post_id = p.id
         WHERE p.user_id = $1
           AND p.status = 'published'
           AND p.published_at >= CURRENT_DATE - (${daysPlaceholder}::int * INTERVAL '1 day')
           ${accountId ? `AND $${platformFilter !== "all" ? 3 : 2} = ANY(p.account_ids)` : `AND p.platform IN (
             SELECT DISTINCT sa.platform FROM social_accounts sa
             WHERE sa.user_id = $1 AND sa.connection_status = 'connected'
             ${platformFilter !== "all" ? `AND sa.platform = $${platformParamIndex}` : ""}
           )`}
           ${platformFilter !== "all" && !accountId ? `AND p.platform = $${platformParamIndex}` : ""}
         GROUP BY p.id
         ORDER BY p.published_at DESC NULLS LAST, p.created_at DESC`,
       daysParam
     )

    interface PostItem {
      id: string
      content: string
      platform: string
      publishedAt: string
      mediaUrls: string[]
      likes: number
      comments: number
      shares: number
      reach: number
      impressions: number
      views: number
      saved: number
      totalInteractions: number
    }

    const allPosts: PostItem[] = allPostsRows.map((row) => ({
      id: row.id,
      content: row.content,
      platform: row.platform,
      publishedAt: row.published_at ?? row.created_at,
      mediaUrls: row.media_urls ?? [],
      likes: parseInt(row.likes, 10),
      comments: parseInt(row.comments, 10),
      shares: parseInt(row.shares, 10),
      reach: parseInt(row.reach, 10),
      impressions: parseInt(row.impressions, 10),
      views: parseInt(row.views, 10),
      saved: parseInt(row.saved, 10),
      totalInteractions: parseInt(row.total_interactions, 10),
    }))

  const connectedAccounts = await query<{
    account_id: string
    platform: string
    access_token: string
    refresh_token: string | null
    page_id: string | null
  }>(
    `SELECT account_id, platform, access_token, refresh_token, page_id
     FROM social_accounts
     WHERE user_id = $1 AND connection_status = 'connected'
     ${platformFilter !== "all" ? `AND platform = $2` : ""}
     ${accountId ? `AND account_id = $${platformFilter !== "all" ? 3 : 2}` : ""}`,
    accountId
      ? [payload.sub, ...(platformFilter !== "all" ? [platformFilter] : []), accountId]
      : (platformFilter !== "all" ? [payload.sub, platformFilter] : [payload.sub])
  )

  const livePostsByExternalId = new Map<string, {
    reactions: number; comments: number; shares: number; reach: number
     impressions: number; message: string; createdTime: string
     fullPicture?: string; platform: string
   }>()

  for (const account of connectedAccounts) {
    try {
      let effectiveToken = account.access_token
      if (account.platform === "youtube") {
        const fresh = await refreshYouTubeToken(account.access_token)
        if (fresh) effectiveToken = fresh
      } else if (account.platform === "tiktok" && account.refresh_token) {
        const clientKey = process.env.NEXT_PUBLIC_TIKTOK_CLIENT_KEY
        const clientSecret = process.env.TIKTOK_CLIENT_SECRET
        if (clientKey && clientSecret) {
          const res = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              client_key: clientKey,
              client_secret: clientSecret,
              grant_type: "refresh_token",
              refresh_token: account.refresh_token,
            }).toString(),
          })
          const data = await res.json()
          if (!data.error && data.access_token) effectiveToken = data.access_token as string
        }
      }
      const adapter = AdapterFactory.getAdapter(
        account.platform as Platform,
        effectiveToken,
        account.account_id,
        account.page_id ?? undefined
      )

        // For Facebook: use new fetchPageInsights method that batches all metrics (docs section 2 & 11)
        if (account.platform === "facebook" && "fetchPageInsights" in adapter && typeof adapter.fetchPageInsights === "function") {
          try {
            const insights = await adapter.fetchPageInsights(days)
            if (insights) {
              // Always aggregate insights if we got a response, even if individual metrics are 0
              if (!livePageAnalyticsByPlatform[account.platform]) {
                livePageAnalyticsByPlatform[account.platform] = { reach: 0, impressions: 0, views: 0, mediaViews: 0, mediaViewsUnique: 0, followers: 0 }
              }
              livePageAnalyticsByPlatform[account.platform].reach += insights.reach
              livePageAnalyticsByPlatform[account.platform].impressions += insights.impressions
              livePageAnalyticsByPlatform[account.platform].views += insights.views
              livePageAnalyticsByPlatform[account.platform].mediaViews += insights.mediaViews
              livePageAnalyticsByPlatform[account.platform].mediaViewsUnique += insights.mediaViewsUnique
              livePageAnalyticsByPlatform[account.platform].followers += insights.followers
            }
          } catch {}
        }

      if (typeof adapter.fetchPagePosts !== "function") continue
      const livePosts = await adapter.fetchPagePosts()
      for (const lp of livePosts) {
        livePostsByExternalId.set(lp.externalId, {
          reactions: lp.reactions,
          comments: lp.comments,
          shares: lp.shares,
          reach: lp.reach,
          impressions: lp.impressions,
          message: lp.message,
          createdTime: lp.createdTime,
          fullPicture: lp.fullPicture,
          platform: account.platform,
        })
      }

       // For Facebook: if per-post reach is all zero (no pages_read_engagement permission),
       // the page-level getAnalytics() call already ran above and its totals are in
       // livePageAnalyticsByPlatform. No need to re-sum here.
       // For other platforms: sum post-level reach as the page-level fallback.
       if (account.platform !== "facebook" && livePosts.length > 0) {
         const sumReach = livePosts.reduce((s, p) => s + p.reach, 0)
         const sumImpressions = livePosts.reduce((s, p) => s + p.impressions, 0)
         if (sumReach > 0 || sumImpressions > 0) {
           if (!livePageAnalyticsByPlatform[account.platform]) {
             livePageAnalyticsByPlatform[account.platform] = { reach: 0, impressions: 0, views: 0, mediaViews: 0, mediaViewsUnique: 0, followers: 0 }
           }
           livePageAnalyticsByPlatform[account.platform].reach += sumReach
           livePageAnalyticsByPlatform[account.platform].impressions += sumImpressions
         }
       }
     } catch {}
   }

   // Capture mediaViews metrics from Facebook page-level analytics
   if (livePageAnalyticsByPlatform.facebook) {
     metrics.mediaViews = livePageAnalyticsByPlatform.facebook.mediaViews ?? 0
     metrics.mediaViewsUnique = livePageAnalyticsByPlatform.facebook.mediaViewsUnique ?? 0
   }

   if (allPosts.length === 0) {
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - days)
     for (const [externalId, lp] of livePostsByExternalId) {
       const postDate = lp.createdTime ? new Date(lp.createdTime) : null
       if (postDate && postDate < cutoff) continue
        allPosts.push({
          id: externalId,
          content: lp.message,
          platform: lp.platform,
          publishedAt: lp.createdTime,
          mediaUrls: lp.fullPicture ? [lp.fullPicture] : [],
          likes: lp.reactions,
          comments: lp.comments,
          shares: lp.shares,
          reach: lp.reach,
          impressions: lp.impressions,
          views: 0,
          saved: 0,
          totalInteractions: 0,
        })
     }
    allPosts.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
  } else {
    for (const post of allPosts) {
      const hasStats =
        post.likes > 0 || post.comments > 0 || post.shares > 0 ||
        post.reach > 0 || post.impressions > 0
      if (hasStats) continue
      const dbRow = allPostsRows.find((r) => r.id === post.id)
      const extId = dbRow?.external_id
      if (extId) {
        const live = livePostsByExternalId.get(extId)
        if (live) {
          post.likes = live.reactions
          post.comments = live.comments
          post.shares = live.shares
          post.reach = live.reach
          post.impressions = live.impressions
        }
      } else {
        const normalize = (s: string) => s.trim().toLowerCase().slice(0, 80)
        const postSnippet = normalize(post.content)
        for (const [, lp] of livePostsByExternalId) {
          if (lp.platform !== post.platform) continue
          if (normalize(lp.message) === postSnippet) {
            post.likes = lp.reactions
            post.comments = lp.comments
            post.shares = lp.shares
            post.reach = lp.reach
            post.impressions = lp.impressions
            break
          }
        }
      }
    }

    for (const [externalId, lp] of livePostsByExternalId) {
      const alreadyPresent = allPostsRows.some((r) => r.external_id === externalId)
      if (alreadyPresent) continue
      const normalize = (s: string) => s.trim().toLowerCase().slice(0, 80)
      const liveSnippet = normalize(lp.message)
      const matchedByContent = allPosts.some(
        (p) => p.platform === lp.platform && normalize(p.content) === liveSnippet
      )
      if (matchedByContent) continue
      // Enforce date range on live-only posts injected into existing DB results
      const cutoff = new Date()
      cutoff.setDate(cutoff.getDate() - days)
       const postDate = lp.createdTime ? new Date(lp.createdTime) : null
       if (postDate && postDate < cutoff) continue
        allPosts.push({
          id: externalId,
          content: lp.message,
          platform: lp.platform,
          publishedAt: lp.createdTime,
          mediaUrls: lp.fullPicture ? [lp.fullPicture] : [],
          likes: lp.reactions,
          comments: lp.comments,
          shares: lp.shares,
          reach: lp.reach,
          impressions: lp.impressions,
          views: 0,
          saved: 0,
          totalInteractions: 0,
        })
     }
     allPosts.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime())
  }

  const metricsAreEmpty =
    metrics.likes === 0 && metrics.comments === 0 && metrics.shares === 0 &&
    metrics.reach === 0 && metrics.impressions === 0

  // ALWAYS calculate metrics from live posts first, then fall back to DB cache if no live data
  // This ensures we always get the most current data from Facebook
  if (allPosts.length > 0) {
    let liveMetrics = { likes: 0, comments: 0, shares: 0, reach: 0, impressions: 0, views: 0 }
    for (const post of allPosts) {
      liveMetrics.likes += post.likes
      liveMetrics.comments += post.comments
      liveMetrics.shares += post.shares
      liveMetrics.reach += post.reach
      if (post.platform === "youtube") {
        liveMetrics.views += post.impressions
      } else {
        liveMetrics.impressions += post.impressions
      }
    }
    
    // Use live metrics if they have data, otherwise use DB cache
    if (liveMetrics.likes > 0 || liveMetrics.comments > 0 || liveMetrics.shares > 0) {
      metrics.likes = liveMetrics.likes
      metrics.comments = liveMetrics.comments
      metrics.shares = liveMetrics.shares
    }
    
    // For reach/impressions, always prefer live data (DB cache is often stale)
    if (liveMetrics.reach > 0 || liveMetrics.impressions > 0 || liveMetrics.views > 0) {
      metrics.reach = liveMetrics.reach
      metrics.impressions = liveMetrics.impressions
      metrics.views = liveMetrics.views
    }
  }

  // If reach/impressions are still 0 after post-level aggregation, use page-level analytics fallback
  if (metrics.reach === 0 || metrics.impressions === 0) {
    for (const [, pageLive] of Object.entries(livePageAnalyticsByPlatform)) {
      if (metrics.reach === 0) metrics.reach += pageLive.reach
      if (metrics.impressions === 0) metrics.impressions += pageLive.impressions
    }
  }

  if (allPosts.length > 0) {
    const liveStatsByPlatform: Record<string, { likes: number; comments: number; shares: number; reach: number; views: number }> = {}
    for (const post of allPosts) {
      if (!liveStatsByPlatform[post.platform]) {
        liveStatsByPlatform[post.platform] = { likes: 0, comments: 0, shares: 0, reach: 0, views: 0 }
      }
      const s = liveStatsByPlatform[post.platform]
      s.likes += post.likes
      s.comments += post.comments
      s.shares += post.shares
      s.reach += post.reach
      s.views += post.impressions
    }

    for (const stat of platformStats) {
      const live = liveStatsByPlatform[stat.platform]
      const pageLive = livePageAnalyticsByPlatform[stat.platform]
      if (live) {
        if (stat.reach === 0) stat.reach = live.reach > 0 ? live.reach : (pageLive?.reach ?? 0)
        if (stat.views === 0) stat.views = live.views
        if (stat.engagement === 0) {
          const interactions = live.likes + live.comments + live.shares
          const effectiveReach = live.reach > 0 ? live.reach : (pageLive?.reach ?? 0)
          const base = live.views > 0 ? live.views : effectiveReach > 0 ? effectiveReach : stat.followers
          stat.engagement = base > 0 ? Math.round((interactions / base) * 100 * 10) / 10 : 0
        }
      } else if (pageLive) {
        if (stat.reach === 0) stat.reach = pageLive.reach
      }
    }
  }

  const topPosts = [...allPosts]
    .sort((a, b) => (b.likes + b.comments + b.shares) - (a.likes + a.comments + a.shares))
    .slice(0, 5)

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
       AND sa.connection_status = 'connected'
       AND aa.date >= CURRENT_DATE - (${trendsDaysPlaceholder}::int * INTERVAL '1 day')
       ${platformFilter !== "all" ? `AND sa.platform = $2` : ""}
       ${accountId ? `AND sa.account_id = $${platformFilter !== "all" ? 3 : 2}` : ""}
     GROUP BY aa.date, sa.platform
     ORDER BY aa.date ASC`,
    trendsDaysParam
  )

  const trendsMap: Record<string, Record<string, number>> = {}
  for (const row of trendsRows) {
    if (!trendsMap[row.date]) trendsMap[row.date] = {}
    const engagement =
      parseInt(row.total_likes, 10) + parseInt(row.total_comments, 10) + parseInt(row.total_shares, 10)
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

  return { metrics, platformStats, topPosts, allPosts, trends }
  })

  return NextResponse.json(result)
}
