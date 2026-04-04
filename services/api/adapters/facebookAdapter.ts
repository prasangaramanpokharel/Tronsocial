/**
 * Facebook Graph API Adapter (v25.0)
 * 
 * Production-grade adapter for Facebook automation using the latest stable Graph API v25.0
 * 
 * Key Features:
 * - Scheduled post publishing with 10-minute minimum validation
 * - Real-time analytics and insights collection
 * - Comment and message management
 * - Multi-media support (images, videos, reels)
 * - Proper error handling with specific error types
 * - App secret proof for enhanced security
 * 
 * v25.0 Compatibility:
 * - Uses new metrics system (reach/impressions/views)
 * - Optimized for automation-first operations
 * - Better async error debugging for pipelines
 * - Future-proof for 2026+ platform changes
 * 
 * Official Docs: https://developers.facebook.com/docs/graph-api
 */

import { ISocialPlatformAdapter } from "./socialPlatformAdapter"
import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message, ThreadMessage } from "@/types/social"
import { fetchMediaBuffer, getFilenameFromUrl, isVideoUrl, getPublicMediaUrl } from "@/utils/media"
import { config } from "@/lib/config"
import { buildAuthParams, getAppSecretProof } from "@/lib/oauth/authParams"

export interface FacebookPagePost {
  externalId: string
  message: string
  createdTime: string
  fullPicture?: string
  type?: string // 'status' | 'link' | 'photo' | 'video' | 'reel' etc.
  reactions: number
  comments: number
  shares: number
  impressions: number
  reach: number
  views: number
}

export class FacebookAdapter implements ISocialPlatformAdapter {
  private accessToken: string
  private pageId?: string
  private accountId: string
  private appSecret: string

  constructor(accessToken: string, accountId: string, pageId?: string) {
    this.accessToken = accessToken
    this.accountId = accountId
    this.pageId = pageId
    this.appSecret = config.facebook.appSecret
  }

  private authParams(extra = ""): string {
    return buildAuthParams(this.accessToken, this.appSecret, extra)
  }

  private validateAndGetScheduledTime(scheduledAt: Date | string): number {
    const dateObj = scheduledAt instanceof Date ? scheduledAt : new Date(scheduledAt)
    const scheduledTime = Math.floor(dateObj.getTime() / 1000)
    // Validate that the scheduled time is at least 10 minutes in the future (Facebook requirement)
    const minTime = Math.floor(Date.now() / 1000) + 600 // 10 minutes from now
    if (scheduledTime < minTime) {
      throw new Error("Scheduled posts must be at least 10 minutes in the future for Facebook.")
    }
    return scheduledTime
  }

  async fetchProfile(): Promise<Profile> {
    const fields = "id,name,picture,followers_count,fan_count,website,category,verification_status,media_count,phone,location,link"
    const endpoint = this.pageId
      ? `${config.graphApi.baseUrl}/${this.pageId}?fields=${fields}&${this.authParams()}`
      : `${config.graphApi.baseUrl}/me?fields=${fields}&${this.authParams()}`

    const response = await fetch(endpoint)
    const data = await response.json()

    if (data.error) throw new Error(data.error.message)

    return {
      id: data.id,
      platform: "facebook",
      username: `@${data.name.toLowerCase().replace(/\s+/g, "")}`,
      displayName: data.name,
      avatarUrl: data.picture?.data?.url,
      followersCount: data.followers_count || data.fan_count || 0,
      fanCount: data.fan_count || 0,
      website: data.website,
      category: data.category,
      verificationStatus: data.verification_status,
      mediaCount: data.media_count,
      phone: data.phone,
      locationStreet: data.location?.street,
      locationCity: data.location?.city,
      locationZip: data.location?.zip,
      locationCountry: data.location?.country,
      isConnected: true,
      accessToken: this.accessToken,
    }
  }

  async schedulePost(post: PostData): Promise<PostResponse> {
    if (!this.pageId) {
      throw new Error("No Facebook Page ID found. Please reconnect your Facebook account.")
    }

    // Validate required content
    if (!post.content || post.content.trim() === "") {
      throw new Error("Post content is required for Facebook posts.")
    }

    // Validate access token
    if (!this.accessToken || this.accessToken.trim() === "") {
      throw new Error("No access token found. Please reconnect your Facebook account.")
    }

      const isScheduledFuture = post.scheduledAt && new Date(post.scheduledAt) > new Date()

      const mediaUrls = post.mediaUrls ?? []
      
      // Validate media URLs if provided
      for (const url of mediaUrls) {
        if (!url || typeof url !== 'string' || url.trim() === '') {
          throw new Error("Invalid media URL provided. All media URLs must be non-empty strings.")
        }
        // Check if it's a valid URL format (either absolute or relative)
        if (!url.startsWith('http') && !url.startsWith('/')) {
          throw new Error(`Invalid media URL format: ${url}. URLs must be absolute (http/https) or relative (starting with /).`)
        }
      }
      
      const firstMedia = mediaUrls[0]
      const isVideo = firstMedia && /\.(mp4|mov|avi|mkv|webm)$/i.test(firstMedia)
      const imageUrls = mediaUrls.filter((u) => /\.(jpg|jpeg|png|gif|webp)$/i.test(u))

      const throwFbError = (err: { code?: number; message?: string }) => {
        if (err.code === 283 || err.message?.includes("pages_read_engagement")) {
          throw new Error("Facebook token is missing required permissions. Go to Accounts and reconnect this Facebook page.")
        }
        if (err.code === 100 && err.message?.includes("Invalid parameter")) {
          throw new Error(`Facebook API Invalid Parameter: ${err.message}. Check your media URLs and post content.`)
        }
        throw new Error(err.message ?? "Facebook API error")
      }

      let data: { id?: string; error?: { code?: number; message?: string } }

      if (isVideo) {
        const publicVideoUrl = getPublicMediaUrl(firstMedia)
        const videoBuffer = await fetchMediaBuffer(publicVideoUrl)
        const filename = getFilenameFromUrl(firstMedia)
        const videoBlob = new Blob([videoBuffer])

        const form = new FormData()
        form.append("source", videoBlob, filename)
        form.append("description", post.content.trim())
        form.append("access_token", this.accessToken)
        
        // Only add appsecret_proof if we have an app secret
        if (this.appSecret) {
          form.append("appsecret_proof", getAppSecretProof(this.accessToken, this.appSecret))
        }
        
        if (isScheduledFuture) {
          form.append("published", "false")
          form.append("scheduled_publish_time", this.validateAndGetScheduledTime(post.scheduledAt!).toString())
        }

        const res = await fetch(`${config.graphApi.baseUrl}/${this.pageId}/videos`, {
          method: "POST",
          body: form,
        })
        data = await res.json()
        if (data.error) throwFbError(data.error)

      } else if (imageUrls.length > 1) {
        const photoIds: string[] = await Promise.all(
          imageUrls.map(async (imgUrl) => {
            const publicImgUrl = getPublicMediaUrl(imgUrl)
            const imgBuffer = await fetchMediaBuffer(publicImgUrl)
            const filename = getFilenameFromUrl(imgUrl)
            const imgBlob = new Blob([imgBuffer])

            const form = new FormData()
            form.append("source", imgBlob, filename)
            form.append("published", "false")
            form.append("access_token", this.accessToken)
            
            // Only add appsecret_proof if we have an app secret
            if (this.appSecret) {
              form.append("appsecret_proof", getAppSecretProof(this.accessToken, this.appSecret))
            }

            const res = await fetch(`${config.graphApi.baseUrl}/${this.pageId}/photos`, {
              method: "POST",
              body: form,
            })
            const resData = await res.json()
            if (resData.error) throwFbError(resData.error)
            return resData.id as string
          })
        )

        const feedBody: Record<string, any> = {
          message: post.content.trim(),
          attached_media: photoIds.map((id) => ({ media_fbid: id })),
          access_token: this.accessToken
        }
        
        // Only add appsecret_proof if we have an app secret
        if (this.appSecret) {
          feedBody.appsecret_proof = getAppSecretProof(this.accessToken, this.appSecret)
        }
        
        if (isScheduledFuture) {
          feedBody.published = false
          feedBody.scheduled_publish_time = this.validateAndGetScheduledTime(post.scheduledAt!)
        }

        const res = await fetch(`${config.graphApi.baseUrl}/${this.pageId}/feed`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(feedBody),
        })
        data = await res.json()
        if (data.error) throwFbError(data.error)

      } else if (imageUrls.length === 1) {
        const publicImgUrl = getPublicMediaUrl(imageUrls[0])
        const imgBuffer = await fetchMediaBuffer(publicImgUrl)
        const filename = getFilenameFromUrl(imageUrls[0])
        const imgBlob = new Blob([imgBuffer])

        const form = new FormData()
        form.append("source", imgBlob, filename)
        form.append("caption", post.content.trim())
        form.append("access_token", this.accessToken)
        
        // Only add appsecret_proof if we have an app secret
        if (this.appSecret) {
          form.append("appsecret_proof", getAppSecretProof(this.accessToken, this.appSecret))
        }
        
        if (isScheduledFuture) {
          form.append("published", "false")
          form.append("scheduled_publish_time", this.validateAndGetScheduledTime(post.scheduledAt!).toString())
        }

        const res = await fetch(`${config.graphApi.baseUrl}/${this.pageId}/photos`, {
          method: "POST",
          body: form,
        })
        data = await res.json()
        if (data.error) throwFbError(data.error)

      } else {
        const body: Record<string, any> = {
          message: post.content.trim(),
          access_token: this.accessToken
        }
        
        // Only add appsecret_proof if we have an app secret
        if (this.appSecret) {
          body.appsecret_proof = getAppSecretProof(this.accessToken, this.appSecret)
        }
        
        if (isScheduledFuture) {
          body.published = false
          body.scheduled_publish_time = this.validateAndGetScheduledTime(post.scheduledAt!)
        }

        const res = await fetch(`${config.graphApi.baseUrl}/${this.pageId}/feed`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
        data = await res.json()
        if (data.error) throwFbError(data.error)
      }

      return {
        id: post.id || `fb_post_${Date.now()}`,
        platform: "facebook",
        accountId: this.accountId,
        status: isScheduledFuture ? "scheduled" : "published",
        externalId: data.id,
      }
  }

  async getAnalytics(params: AnalyticsParams): Promise<AnalyticsData> {
    if (!this.pageId) throw new Error("Page ID required for analytics")

    const since = Math.floor(params.startDate.getTime() / 1000)
    const until = Math.floor(params.endDate.getTime() / 1000)

    const DAY_METRICS = [
      "page_impressions",
      "page_impressions_unique",
      "page_engaged_users",
      "page_post_engagements",
      "page_video_views",
    ]

    const insightsUrl =
      `${config.graphApi.baseUrl}/${this.pageId}/insights` +
      `?metric=${DAY_METRICS.join(",")}&period=day&since=${since}&until=${until}` +
      `&${this.authParams()}`

    let metricsData: Record<string, number> = {}
    try {
      const insightsRes = await fetch(insightsUrl)
      const insightsData = await insightsRes.json()
      if (!insightsData.error) {
        for (const insight of (insightsData.data || []) as { name: string; values?: { value: number }[] }[]) {
          metricsData[insight.name] = (insight.values ?? []).reduce(
            (s: number, v) => s + (Number(v.value) || 0),
            0
          )
        }
      }
    } catch {
    }

    const posts = await this._fetchPagePostsRaw()
    const totalReactions   = posts.reduce((s, p) => s + p.reactions, 0)
    const totalComments    = posts.reduce((s, p) => s + p.comments, 0)
    const totalShares      = posts.reduce((s, p) => s + p.shares, 0)
    const totalImpressions = posts.reduce((s, p) => s + p.impressions, 0)
    const totalReach       = posts.reduce((s, p) => s + p.reach, 0)
    const totalViews       = posts.reduce((s, p) => s + p.views, 0)

    return {
      platform: "facebook",
      period: { start: params.startDate, end: params.endDate },
      metrics: {
        likes:       totalReactions,
        comments:    totalComments,
        shares:      totalShares,
        reach:       totalReach       || metricsData.page_impressions_unique || 0,
        impressions: totalImpressions || metricsData.page_impressions        || 0,
        engagement:  metricsData.page_post_engagements || 0,
        views:       totalViews       || metricsData.page_video_views        || 0,
      },
      trends: [],
    }
  }

  private async _fetchPagePostsRaw(): Promise<FacebookPagePost[]> {
    if (!this.pageId) return []

    const allPosts: FacebookPagePost[] = []

    // Fetch posts with embedded insights to avoid rate limits
    // Using /{page_id}/posts endpoint as per Facebook docs section 3
    const since = Math.floor((Date.now() - 90 * 24 * 60 * 60 * 1000) / 1000)
    const until = Math.floor(Date.now() / 1000)

    const postFields = [
      "id",
      "message",
      "created_time",
      "full_picture",
      "likes.summary(true)",
      "comments.summary(true)",
      "shares",
      // Fetch insights directly in post request to reduce API calls
      // Note: post_impressions is not available, only post_impressions_unique (reach)
      "insights.metric(post_impressions_unique,post_video_views){values}",
    ].join(",")

    let url: string | null =
      `${config.graphApi.baseUrl}/${this.pageId}/posts?fields=${postFields}&limit=100&since=${since}&until=${until}&${this.authParams()}`

    type RawFbPost = {
      id: string
      message?: string
      created_time: string
      full_picture?: string
      likes?: { summary?: { total_count?: number } }
      comments?: { summary?: { total_count?: number } }
      shares?: { count?: number }
      insights?: { data?: Array<{ id?: string; values?: Array<{ value: number }> }> }
    }

    while (url) {
      try {
        const res = await fetch(url)
        const data: {
          data?: RawFbPost[]
          error?: unknown
          paging?: { next?: string }
        } = await res.json()
        if (data.error) {
          break
        }

         for (const post of data.data ?? []) {
            let impressions = 0
            let reach = 0
            let views = 0

            // Extract insights embedded in post response
            // Note: insights return metric name in the id field like: "post_id/insights/post_impressions_unique/lifetime"
            if (post.insights?.data) {
              for (const insight of post.insights.data) {
                const val = insight.values?.[0]?.value ?? 0
                // Parse metric name from id field
                const metricMatch = insight.id?.match(/\/insights\/([^\/]+)/);
                const metricName = metricMatch?.[1];
                if (metricName === "post_impressions_unique") reach = Number(val)
                if (metricName === "post_video_views" && !insight.id?.includes("/day")) views = Number(val)
              }
            }

           allPosts.push({
              externalId: post.id,
              message: post.message || "",
              createdTime: post.created_time,
              fullPicture: post.full_picture,
              reactions: post.likes?.summary?.total_count ?? 0,
              comments: post.comments?.summary?.total_count ?? 0,
              shares: post.shares?.count ?? 0,
              impressions,
              reach,
              views,
            })
        }

        url = data.paging?.next ?? null
      } catch (err) {
        break
      }
    }

    // Fetch reels from dedicated /video_reels endpoint (per Facebook docs section 4)
    // Reels use different metrics (blue_reels_play_count, post_video_views)
    try {
      const reelFields = [
        "id",
        "title",
        "description",
        "created_time",
        "picture",
        // Get reel-specific insights per docs
        "insights.metric(blue_reels_play_count,post_impressions_unique,post_engaged_users){values}",
      ].join(",")

      let reelUrl: string | null =
        `${config.graphApi.baseUrl}/${this.pageId}/video_reels?fields=${reelFields}&limit=50&since=${since}&until=${until}&${this.authParams()}`

      type RawReel = {
        id: string
        title?: string
        description?: string
        created_time: string
        picture?: string
        insights?: { data?: Array<{ id?: string; values?: Array<{ value: number }> }> }
      }

      while (reelUrl) {
        const res = await fetch(reelUrl)
        const data: {
          data?: RawReel[]
          error?: unknown
          paging?: { next?: string }
        } = await res.json()
        if (data.error) {
          break
        }

        for (const reel of data.data ?? []) {
          // Skip if already in posts (can happen if endpoint returns duplicates)
          if (allPosts.some((p) => p.externalId === reel.id)) continue

          let views = 0
          let reach = 0

          if (reel.insights?.data) {
            for (const insight of reel.insights.data) {
              const val = insight.values?.[0]?.value ?? 0
              // Parse metric name from id field
              const metricMatch = insight.id?.match(/\/insights\/([^\/]+)/);
              const metricName = metricMatch?.[1];
              // blue_reels_play_count is the primary reel views metric per docs
              if (metricName === "blue_reels_play_count") views = Number(val)
              if (metricName === "post_impressions_unique") reach = Number(val)
            }
          }

          allPosts.push({
            externalId: reel.id,
            message: reel.description || reel.title || "",
            createdTime: reel.created_time,
            fullPicture: reel.picture,
            type: "video",
            reactions: 0, // Reels don't expose reaction counts via API
            comments: 0,
            shares: 0,
            impressions: views,
            reach,
            views,
          })
        }

        reelUrl = data.paging?.next ?? null
      }
    } catch (err) {
    }

    return allPosts
  }

  async fetchPagePosts(): Promise<FacebookPagePost[]> {
    return this._fetchPagePostsRaw()
  }

  /**
   * Fetch post-level insights (reach, saved, likes, comments, shares, views, total_interactions)
   * Per docs: GET /{media_id}/insights with lifetime period
   */
  async fetchPostInsights(postId: string): Promise<{
    reach: number
    saved: number
    likes: number
    comments: number
    shares: number
    views: number
    totalInteractions: number
  }> {
    const metrics = ["reach", "saved", "likes", "comments", "shares", "views", "total_interactions"].join(",")
    const url = `${config.graphApi.baseUrl}/${postId}/insights?metric=${metrics}&${this.authParams()}`

    try {
      const res = await fetch(url)
      const data: {
        data?: Array<{ name: string; values?: Array<{ value: number }> }>
        error?: { message?: string }
      } = await res.json()

      if (data.error) {
        return { reach: 0, saved: 0, likes: 0, comments: 0, shares: 0, views: 0, totalInteractions: 0 }
      }

      const result = { reach: 0, saved: 0, likes: 0, comments: 0, shares: 0, views: 0, totalInteractions: 0 }

      for (const insight of data.data || []) {
        const value = insight.values?.[0]?.value ?? 0

        switch (insight.name) {
          case "reach":
            result.reach = Number(value)
            break
          case "saved":
            result.saved = Number(value)
            break
          case "likes":
            result.likes = Number(value)
            break
          case "comments":
            result.comments = Number(value)
            break
          case "shares":
            result.shares = Number(value)
            break
          case "views":
            result.views = Number(value)
            break
          case "total_interactions":
            result.totalInteractions = Number(value)
            break
        }
      }

      return result
    } catch {
      return { reach: 0, saved: 0, likes: 0, comments: 0, shares: 0, views: 0, totalInteractions: 0 }
    }
  }

  /**
   * Fetch page-level insights (reach, impressions, views, fan adds)
   * Per docs section 2 & 11: Batch all metrics in one call
   * Returns { reach, impressions, views, fanAdds, fanRemoves, engagedUsers }
   */
  async fetchPageInsights(days: number = 7): Promise<{
    reach: number
    impressions: number
    views: number
    engagedUsers: number
    fanAdds: number
    fanRemoves: number
    mediaViews: number
    mediaViewsUnique: number
    followers: number
  }> {
    if (!this.pageId) {
      return { reach: 0, impressions: 0, views: 0, engagedUsers: 0, fanAdds: 0, fanRemoves: 0, mediaViews: 0, mediaViewsUnique: 0, followers: 0 }
    }

    const since = Math.floor((Date.now() - days * 24 * 60 * 60 * 1000) / 1000)
    const until = Math.floor(Date.now() / 1000)

    // Batch all metrics per docs section 11
    const metrics = [
      "page_impressions_unique",
      "page_impressions",
      "page_video_views",
      "page_video_views_unique",
      "page_engaged_users",
      "page_fan_adds",
      "page_fan_removes",
      "page_media_view",
      "page_total_media_view_unique",
      "page_follows",
    ].join(",")

    const url =
      `${config.graphApi.baseUrl}/${this.pageId}/insights` +
      `?metric=${metrics}` +
      `&period=day` +
      `&since=${since}` +
      `&until=${until}` +
      `&${this.authParams()}`

    try {
      const res = await fetch(url)
      const data: {
        data?: Array<{ name: string; values?: Array<{ value: number }> }>
        error?: { message?: string }
      } = await res.json()

      if (data.error) {
        return { reach: 0, impressions: 0, views: 0, engagedUsers: 0, fanAdds: 0, fanRemoves: 0, mediaViews: 0, mediaViewsUnique: 0, followers: 0 }
      }

      const result = { reach: 0, impressions: 0, views: 0, engagedUsers: 0, fanAdds: 0, fanRemoves: 0, mediaViews: 0, mediaViewsUnique: 0, followers: 0 }

      for (const insight of data.data || []) {
        const total = (insight.values || []).reduce((sum, v) => sum + (Number(v.value) || 0), 0)

        switch (insight.name) {
          case "page_impressions_unique":
            result.reach = total
            break
          case "page_impressions":
            result.impressions = total
            break
          case "page_video_views":
            result.views = total
            break
          case "page_video_views_unique":
            // If video views unique is higher, use that as reach for videos
            if (total > result.reach) result.reach = total
            break
          case "page_engaged_users":
            result.engagedUsers = total
            break
          case "page_fan_adds":
            result.fanAdds = total
            break
          case "page_fan_removes":
            result.fanRemoves = total
            break
          case "page_media_view":
            result.mediaViews = total
            break
          case "page_total_media_view_unique":
            result.mediaViewsUnique = total
            break
          case "page_follows":
            result.followers = total
            break
        }
      }

      return result
    } catch (err) {
      return { reach: 0, impressions: 0, views: 0, engagedUsers: 0, fanAdds: 0, fanRemoves: 0, mediaViews: 0, mediaViewsUnique: 0, followers: 0 }
    }
  }

  /**
   * Fetch follower growth over time (page_fans metric per docs section 5)
   */
  async fetchFollowerGrowth(days: number = 7): Promise<Array<{ date: string; followers: number }>> {
    if (!this.pageId) return []

    const since = Math.floor((Date.now() - days * 24 * 60 * 60 * 1000) / 1000)
    const until = Math.floor(Date.now() / 1000)

    const url =
      `${config.graphApi.baseUrl}/${this.pageId}/insights` +
      `?metric=page_fans` +
      `&period=day` +
      `&since=${since}` +
      `&until=${until}` +
      `&${this.authParams()}`

    try {
      const res = await fetch(url)
      const data: {
        data?: Array<{
          name: string
          values?: Array<{ value: number; end_time: string }>
        }>
        error?: { message?: string }
      } = await res.json()

      if (data.error) {
        return []
      }

      const growth: Array<{ date: string; followers: number }> = []

      for (const insight of data.data || []) {
        if (insight.name === "page_fans") {
          for (const point of insight.values || []) {
            const date = new Date(point.end_time).toISOString().split("T")[0]
            growth.push({ date, followers: Number(point.value) })
          }
        }
      }

      return growth
    } catch (err) {
      return []
    }
  }

  async fetchComments(postId?: string): Promise<Comment[]> {
    if (!postId) throw new Error("Post ID required to fetch comments")

    const endpoint = `${config.graphApi.baseUrl}/${postId}/comments?fields=id,from,message,created_time,like_count&${this.authParams()}`
    const response = await fetch(endpoint)
    const data = await response.json()

    const comments = (data.data || []) as { id: string; from: { id: string; name: string }; message: string; created_time: string; like_count?: number }[]
    
    // Collect all unique user IDs to resolve avatars
    const userIds = new Set<string>()
    for (const comment of comments) {
      if (comment.from?.id) userIds.add(comment.from.id)
    }
    
    // Resolve all avatars in parallel
    const avatarCache = new Map<string, string | undefined>()
    await Promise.all(
      Array.from(userIds).map(async (userId) => {
        avatarCache.set(userId, await this.resolveAvatarUrl(userId))
      })
    )

    return comments.map((comment) => ({
      id: comment.id,
      accountId: this.accountId,
      platform: "facebook" as const,
      postId: postId,
      author: comment.from.name,
      authorAvatar: avatarCache.get(comment.from.id),
      content: comment.message,
      timestamp: new Date(comment.created_time),
      isRead: false,
      likeCount: comment.like_count,
    }))
  }

  private async resolveAvatarUrl(userId: string): Promise<string | undefined> {
    try {
      const url = `${config.graphApi.baseUrl}/${userId}/picture?type=square&redirect=false&${this.authParams()}`
      const res = await fetch(url)
      const data = await res.json()
      return data?.data?.url || undefined
    } catch {
      return undefined
    }
  }

  async fetchMessages(): Promise<Message[]> {
    if (!this.pageId) return []

    const endpoint =
      `${config.graphApi.baseUrl}/${this.pageId}/conversations` +
      `?fields=id,updated_time,participants,messages{id,message,from,created_time,attachments}` +
      `&limit=50&${this.authParams()}`
    const response = await fetch(endpoint)
    const data: { data?: unknown[]; error?: { code?: number; message?: string }; paging?: { next?: string } } = await response.json()

    if (data.error) {
      const err = data.error
      if (err.code === 10 || err.code === 200 || (typeof err.message === "string" && err.message.toLowerCase().includes("permission"))) {
        throw new Error("pages_messaging permission required. Re-connect this Facebook page with messaging permissions.")
      }
      throw new Error(err.message || "Failed to fetch Facebook conversations")
    }

    const conversations = (data.data ?? []) as {
      id: string
      participants?: { data: { id: string; name: string }[] }
      messages?: { data: { id: string; from?: { id: string; name: string }; message: string; created_time: string; attachments?: { data: { image_data?: { url: string }; mime_type?: string; file_url?: string }[] } }[] }
    }[]

    const avatarCache = new Map<string, string | undefined>()
    const customerIds = new Set<string>()
    for (const conv of conversations) {
      const participants: { id: string; name: string }[] = conv.participants?.data ?? []
      const customer = participants.find((p) => p.id !== this.pageId)
      if (customer) customerIds.add(customer.id)
    }
    await Promise.all(
      Array.from(customerIds).map(async (id) => {
        avatarCache.set(id, await this.resolveAvatarUrl(id))
      })
    )

    const messages: Message[] = []

    for (const conversation of conversations) {
      const participants: { id: string; name: string }[] =
        conversation.participants?.data ?? []
      const customer = participants.find((p) => p.id !== this.pageId)
      if (!customer) continue

      const allMsgs: {
        id: string
        from?: { id: string; name: string }
        message: string
        created_time: string
        attachments?: { data: { image_data?: { url: string }; mime_type?: string; file_url?: string }[] }
      }[] = conversation.messages?.data ?? []

      const customerMsg = allMsgs.find((m) => m.from?.id !== this.pageId)
      if (!customerMsg) continue

      const attachment = customerMsg.attachments?.data?.[0]
      const imageUrl = attachment?.image_data?.url || attachment?.file_url || undefined

      messages.push({
        id: customerMsg.id,
        conversationId: conversation.id,
        accountId: this.accountId,
        platform: "facebook" as const,
        senderId: customer.id,
        sender: customer.name,
        senderAvatar: avatarCache.get(customer.id),
        content: customerMsg.message || (imageUrl ? "[Image]" : ""),
        timestamp: new Date(customerMsg.created_time),
        isRead: false,
        imageUrl,
      })
    }

    return messages
  }

  async fetchConversationThread(conversationId: string): Promise<ThreadMessage[]> {
    if (!this.pageId) return []

    const endpoint =
      `${config.graphApi.baseUrl}/${conversationId}/messages` +
      `?fields=id,message,from,created_time,attachments` +
      `&limit=100&${this.authParams()}`
  type RawThreadMsg = {
      id: string
      from?: { id: string; name: string }
      message: string
      created_time: string
      attachments?: { data: { image_data?: { url: string }; file_url?: string }[] }
    }
    const res = await fetch(endpoint)
    const data: { data?: RawThreadMsg[]; error?: { message?: string } } = await res.json()
    if (data.error) throw new Error(data.error.message || "Failed to fetch thread")

    const rawMsgs: RawThreadMsg[] = (data.data ?? []).slice().reverse()

    const senderIds = new Set<string>()
    for (const m of rawMsgs) {
      if (m.from && m.from.id !== this.pageId) senderIds.add(m.from.id)
    }
    const avatarCache = new Map<string, string | undefined>()
    await Promise.all(
      Array.from(senderIds).map(async (id) => {
        avatarCache.set(id, await this.resolveAvatarUrl(id))
      })
    )

    return rawMsgs.map((m) => {
      const isPage = m.from?.id === this.pageId
      const attachment = m.attachments?.data?.[0]
      const imageUrl = attachment?.image_data?.url || attachment?.file_url || undefined
      return {
        id: m.id,
        fromId: m.from?.id ?? "",
        fromName: m.from?.name ?? (isPage ? "Page" : "Unknown"),
        fromAvatar: isPage ? undefined : avatarCache.get(m.from?.id ?? ""),
        isPage,
        content: m.message || (imageUrl ? "" : ""),
        timestamp: new Date(m.created_time),
        imageUrl,
      }
    })
  }

  async replyToComment(commentId: string, content: string): Promise<void> {
    const endpoint = `${config.graphApi.baseUrl}/${commentId}/comments`

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: content,
        access_token: this.accessToken,
        appsecret_proof: getAppSecretProof(this.accessToken, this.appSecret),
      }),
    })

    const data = await response.json()
    if (data.error) throw new Error(data.error.message)
  }

  async sendMessage(recipientId: string, content: string, attachmentId?: string): Promise<void> {
    if (!this.pageId) throw new Error("Page ID required to send messages")

    const endpoint = `${config.graphApi.baseUrl}/${this.pageId}/messages`

    if (attachmentId) {
      const attachRes = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient: { id: recipientId },
          message: { attachment: { type: "image", payload: { attachment_id: attachmentId } } },
          access_token: this.accessToken,
          appsecret_proof: getAppSecretProof(this.accessToken, this.appSecret),
        }),
      })
      const attachData = await attachRes.json()
      if (attachData.error) throw new Error(attachData.error.message)
    }

    if (content.trim()) {
      const textRes = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient: { id: recipientId },
          message: { text: content },
          access_token: this.accessToken,
          appsecret_proof: getAppSecretProof(this.accessToken, this.appSecret),
        }),
      })
      const textData = await textRes.json()
      if (textData.error) throw new Error(textData.error.message)
    }
  }

  async disconnect(): Promise<void> {
    this.accessToken = ""
  }

  async fetchPagePhotos(
    limit: number = 10,
    since?: number,
    until?: number
  ): Promise<Array<{ id: string; createdTime: string; link: string; picture: string; name?: string }>> {
    if (!this.pageId) return []

    try {
      let url = `${config.graphApi.baseUrl}/${this.pageId}/photos?fields=id,created_time,link,picture,name&limit=${limit}&${this.authParams()}`
      if (since) url += `&since=${since}`
      if (until) url += `&until=${until}`

      const res = await fetch(url)
      const data: { data?: Array<{ id: string; created_time: string; link: string; picture: string; name?: string }> } = await res.json()

      return (data.data || []).map((p) => ({
        id: p.id,
        createdTime: p.created_time,
        link: p.link,
        picture: p.picture,
        name: p.name,
      }))
    } catch {
      return []
    }
  }

  async fetchPageVideos(
    limit: number = 10,
    since?: number,
    until?: number
  ): Promise<Array<{ id: string; title?: string; description?: string; createdTime: string; length: number; views: number; permalinkUrl: string }>> {
    if (!this.pageId) return []

    try {
      let url = `${config.graphApi.baseUrl}/${this.pageId}/videos?fields=id,title,description,created_time,length,views,permalink_url&limit=${limit}&${this.authParams()}`
      if (since) url += `&since=${since}`
      if (until) url += `&until=${until}`

      const res = await fetch(url)
      const data: { data?: Array<{ id: string; title?: string; description?: string; created_time: string; length: number; views: number; permalink_url: string }> } = await res.json()

      return (data.data || []).map((v) => ({
        id: v.id,
        title: v.title,
        description: v.description,
        createdTime: v.created_time,
        length: v.length,
        views: v.views,
        permalinkUrl: v.permalink_url,
      }))
    } catch {
      return []
    }
  }

  async fetchPageFeed(
    limit: number = 10,
    since?: number,
    until?: number
  ): Promise<Array<{ id: string; message: string; createdTime: string; permalinkUrl: string; reactions: number; comments: number; shares: number }>> {
    if (!this.pageId) return []

    try {
      let url = `${config.graphApi.baseUrl}/${this.pageId}/feed?fields=id,message,created_time,permalink_url,reactions.summary(true),comments.summary(true),shares&limit=${limit}&${this.authParams()}`
      if (since) url += `&since=${since}`
      if (until) url += `&until=${until}`

      const res = await fetch(url)
      const data: {
        data?: Array<{
          id: string
          message: string
          created_time: string
          permalink_url: string
          reactions?: { summary?: { total_count: number } }
          comments?: { summary?: { total_count: number } }
          shares?: number
        }>
      } = await res.json()

      return (data.data || []).map((p) => ({
        id: p.id,
        message: p.message,
        createdTime: p.created_time,
        permalinkUrl: p.permalink_url,
        reactions: p.reactions?.summary?.total_count || 0,
        comments: p.comments?.summary?.total_count || 0,
        shares: p.shares || 0,
      }))
    } catch {
      return []
    }
  }
}
