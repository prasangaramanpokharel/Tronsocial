import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"
import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"
import type { FacebookPagePost } from "./FacebookAdapter"

const TIKTOK_API_BASE = "https://open.tiktokapis.com/v2"

// ---------------------------------------------------------------------------
// TikTok Content Posting API v2
//
// Scopes used:
//   user.info.basic   — open_id, avatar_url, display_name
//   user.info.stats   — follower_count, following_count, likes_count, video_count
//   video.list        — list public videos with engagement stats
//   video.upload      — inbox/draft upload (SEND_TO_USER_INBOX flow)
//   video.publish     — direct post to feed (PUBLISH_COMPLETE flow)
// ---------------------------------------------------------------------------

interface TikTokCreatorInfo {
  privacy_level_options: string[]
  comment_disabled: boolean
  duet_disabled: boolean
  stitch_disabled: boolean
  max_video_post_duration_sec: number
}

interface TikTokPostStatus {
  status: "PROCESSING_UPLOAD" | "PROCESSING_DOWNLOAD" | "SEND_TO_USER_INBOX" | "PUBLISH_COMPLETE" | "FAILED"
  fail_reason?: string
  publicaly_available_post_id?: string[]
  uploaded_bytes?: number
  downloaded_bytes?: number
}

export class TikTokAdapter implements ISocialPlatformAdapter {
  private accessToken: string
  private accountId: string

  constructor(accessToken: string, accountId?: string) {
    this.accessToken = accessToken
    this.accountId = accountId || `tt_${Date.now()}`
  }

  // -------------------------------------------------------------------------
  // fetchProfile
  // GET /v2/user/info/?fields=open_id,union_id,display_name,avatar_url,follower_count,following_count,likes_count,video_count
  // Scopes: user.info.basic, user.info.stats
  // -------------------------------------------------------------------------
  async fetchProfile(): Promise<Profile> {
    const fields = "open_id,union_id,display_name,avatar_url,follower_count,following_count,likes_count,video_count"
    const response = await fetch(
      `${TIKTOK_API_BASE}/user/info/?fields=${fields}`,
      {
        headers: { Authorization: `Bearer ${this.accessToken}` },
      }
    )
    const data = await response.json()
    if (data.error && data.error.code !== "ok") {
      throw new Error(data.error.message || "Failed to fetch TikTok profile")
    }

    const user = data.data?.user
    return {
      id: user?.open_id || this.accountId,
      platform: "tiktok",
      username: `@${user?.display_name || user?.open_id}`,
      displayName: user?.display_name || user?.open_id || this.accountId,
      avatarUrl: user?.avatar_url || undefined,
      followersCount: user?.follower_count || 0,
      isConnected: true,
      accessToken: this.accessToken,
    }
  }

  // -------------------------------------------------------------------------
  // queryCreatorInfo — REQUIRED before Direct Post
  // POST /v2/post/publish/creator_info/query/
  // Scope: video.publish
  // Rate limit: 20 req/min
  // -------------------------------------------------------------------------
  private async queryCreatorInfo(): Promise<TikTokCreatorInfo> {
    const res = await fetch(`${TIKTOK_API_BASE}/post/publish/creator_info/query/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({}),
    })
    const data = await res.json()
    if (data.error && data.error.code !== "ok") {
      throw new Error(data.error.message || "Failed to query TikTok creator info")
    }
    return data.data as TikTokCreatorInfo
  }

  // -------------------------------------------------------------------------
  // pollPostStatus — poll until terminal state
  // POST /v2/post/publish/status/fetch/
  // Body: { publish_id }
  // Scope: video.upload OR video.publish
  // Rate limit: 30 req/min
  // Terminal states: PUBLISH_COMPLETE, SEND_TO_USER_INBOX, FAILED
  // -------------------------------------------------------------------------
  async pollPostStatus(publishId: string, maxAttempts = 20): Promise<TikTokPostStatus> {
    const POLL_INTERVAL_MS = 3000
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const res = await fetch(`${TIKTOK_API_BASE}/post/publish/status/fetch/`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json; charset=UTF-8",
        },
        body: JSON.stringify({ publish_id: publishId }),
      })
      const data = await res.json()
      if (data.error && data.error.code !== "ok") {
        throw new Error(data.error.message || "Failed to fetch post status")
      }
      const status = data.data as TikTokPostStatus
      if (
        status.status === "PUBLISH_COMPLETE" ||
        status.status === "SEND_TO_USER_INBOX" ||
        status.status === "FAILED"
      ) {
        return status
      }
      // Not yet terminal — wait before polling again
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
    }
    throw new Error("TikTok post status polling timed out")
  }

  // -------------------------------------------------------------------------
  // schedulePost
  //
  // Strategy:
  //   - Image(s) → Photo Post via /v2/post/publish/content/init/
  //     (scope: video.publish; sends up to 35 images as a carousel)
  //   - Video    → Direct Post via /v2/post/publish/video/init/ (PULL_FROM_URL)
  //     Falls back to Inbox Upload (/v2/post/publish/inbox/video/init/) if
  //     creator_info query fails (e.g. scope not yet granted).
  //   - No media + text only → Photo Post with empty images array is not
  //     supported; we send a 1-image post only when images are provided,
  //     otherwise fall through to video path which throws a helpful error.
  // -------------------------------------------------------------------------

  /** Returns true if the URL looks like an image (by extension or common CDN pattern) */
  private isImageUrl(url: string): boolean {
    return /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(url)
  }

  async schedulePost(post: PostData): Promise<PostResponse> {
    const mediaUrls = post.mediaUrls ?? []
    const imageUrls = mediaUrls.filter((u) => this.isImageUrl(u))
    const videoUrl = mediaUrls.find((u) => !this.isImageUrl(u))

    // --- Photo Post path ---
    if (imageUrls.length > 0 && !videoUrl) {
      return this.schedulePhotoPost(post, imageUrls)
    }

    // --- Video path (original logic) ---
    if (!videoUrl) {
      // Text-only: TikTok doesn't support text-only posts via API
      throw new Error("TikTok requires at least one image or video to post")
    }

    let publishId: string
    let usedInboxFallback = false

    try {
      // --- Attempt Direct Post ---
      const creatorInfo = await this.queryCreatorInfo()
      // Pick least restrictive privacy level available to this creator
      const privacyLevel =
        creatorInfo.privacy_level_options?.[0] ?? "SELF_ONLY"

      const initRes = await fetch(`${TIKTOK_API_BASE}/post/publish/video/init/`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json; charset=UTF-8",
        },
        body: JSON.stringify({
          post_info: {
            title: (post.content || "Posted from Vibe Social").slice(0, 150),
            privacy_level: privacyLevel,
            disable_duet: creatorInfo.duet_disabled ?? false,
            disable_comment: creatorInfo.comment_disabled ?? false,
            disable_stitch: creatorInfo.stitch_disabled ?? false,
            video_cover_timestamp_ms: 1000,
          },
          source_info: {
            source: "PULL_FROM_URL",
            video_url: videoUrl,
          },
        }),
      })
      const initData = await initRes.json()
      if (initData.error && initData.error.code !== "ok") {
        throw new Error(initData.error.message || "Direct post init failed")
      }
      publishId = initData.data?.publish_id
    } catch (directPostError) {
      // --- Fallback: Inbox Upload ---
      console.warn("TikTok direct post failed, falling back to inbox upload:", directPostError)
      usedInboxFallback = true

      const inboxRes = await fetch(`${TIKTOK_API_BASE}/post/publish/inbox/video/init/`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json; charset=UTF-8",
        },
        body: JSON.stringify({
          source_info: {
            source: "PULL_FROM_URL",
            video_url: videoUrl,
          },
        }),
      })
      const inboxData = await inboxRes.json()
      if (inboxData.error && inboxData.error.code !== "ok") {
        throw new Error(inboxData.error.message || "Inbox upload init failed")
      }
      publishId = inboxData.data?.publish_id
    }

    if (!publishId) {
      throw new Error("TikTok did not return a publish_id")
    }

    // Poll until terminal state
    let finalStatus: TikTokPostStatus
    try {
      finalStatus = await this.pollPostStatus(publishId)
    } catch (pollError) {
      // If polling fails (network issue, etc.) we still return the publish_id
      // so the caller can retry later
      console.warn("TikTok status polling failed:", pollError)
      return {
        id: post.id || publishId,
        platform: "tiktok",
        accountId: this.accountId,
        status: "scheduled",
        externalId: publishId,
      }
    }

    if (finalStatus.status === "FAILED") {
      return {
        id: post.id || publishId,
        platform: "tiktok",
        accountId: this.accountId,
        status: "failed",
        externalId: publishId,
        error: finalStatus.fail_reason || "TikTok post failed",
      }
    }

    // PUBLISH_COMPLETE or SEND_TO_USER_INBOX (inbox draft)
    const externalPostId =
      finalStatus.publicaly_available_post_id?.[0] ?? publishId

    return {
      id: post.id || externalPostId,
      platform: "tiktok",
      accountId: this.accountId,
      status: usedInboxFallback ? "scheduled" : "published",
      externalId: externalPostId,
    }
  }

  // -------------------------------------------------------------------------
  // schedulePhotoPost — Photo Post via Content Posting API
  // POST /v2/post/publish/content/init/
  // Scope: video.publish
  // Supports 1–35 images. Each image is pulled from a public URL.
  // -------------------------------------------------------------------------
  private async schedulePhotoPost(post: PostData, imageUrls: string[]): Promise<PostResponse> {
    let creatorInfo: TikTokCreatorInfo
    try {
      creatorInfo = await this.queryCreatorInfo()
    } catch {
      // If creator_info fails (scope not granted), return a helpful error
      throw new Error("TikTok photo posts require the video.publish scope. Please reconnect your TikTok account.")
    }

    const privacyLevel = creatorInfo.privacy_level_options?.[0] ?? "SELF_ONLY"

    const initRes = await fetch(`${TIKTOK_API_BASE}/post/publish/content/init/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        post_info: {
          title: (post.content || "Posted from Vibe Social").slice(0, 150),
          privacy_level: privacyLevel,
          disable_comment: creatorInfo.comment_disabled ?? false,
          auto_add_music: true,
        },
        source_info: {
          source: "PULL_FROM_URL",
          photo_cover_index: 0,
          photo_images: imageUrls.slice(0, 35),
        },
        post_mode: "DIRECT_POST",
        media_type: "PHOTO",
      }),
    })
    const initData = await initRes.json()
    if (initData.error && initData.error.code !== "ok") {
      throw new Error(initData.error.message || "TikTok photo post init failed")
    }

    const publishId: string = initData.data?.publish_id
    if (!publishId) {
      throw new Error("TikTok did not return a publish_id for photo post")
    }

    // Poll until terminal state
    let finalStatus: TikTokPostStatus
    try {
      finalStatus = await this.pollPostStatus(publishId)
    } catch {
      return {
        id: post.id || publishId,
        platform: "tiktok",
        accountId: this.accountId,
        status: "scheduled",
        externalId: publishId,
      }
    }

    if (finalStatus.status === "FAILED") {
      return {
        id: post.id || publishId,
        platform: "tiktok",
        accountId: this.accountId,
        status: "failed",
        externalId: publishId,
        error: finalStatus.fail_reason || "TikTok photo post failed",
      }
    }

    const externalPostId = finalStatus.publicaly_available_post_id?.[0] ?? publishId
    return {
      id: post.id || externalPostId,
      platform: "tiktok",
      accountId: this.accountId,
      status: "published",
      externalId: externalPostId,
    }
  }

  // -------------------------------------------------------------------------
  // fetchVideos — internal helper
  // POST /v2/video/list/?fields=id,title,create_time,cover_image_url,like_count,comment_count,share_count,view_count
  // Scope: video.list
  // Returns up to 20 videos (TikTok max_count ceiling).
  // -------------------------------------------------------------------------
  private async fetchVideos(): Promise<Array<{
    id: string
    title: string
    create_time: number     // Unix timestamp (seconds)
    cover_image_url?: string
    like_count: number
    comment_count: number
    share_count: number
    view_count: number
  }>> {
    const fields = "id,title,create_time,cover_image_url,like_count,comment_count,share_count,view_count"
    const res = await fetch(`${TIKTOK_API_BASE}/video/list/?fields=${fields}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({ max_count: 20 }),
    })
    const data = await res.json()
    if (data.error && data.error.code !== "ok") {
      throw new Error(data.error.message || "TikTok video list failed")
    }
    return data.data?.videos ?? []
  }

  // -------------------------------------------------------------------------
  // getAnalytics
  // Aggregates engagement stats across the latest 20 public videos,
  // filtered to the requested date range.
  // Scope: video.list
  // -------------------------------------------------------------------------
  async getAnalytics(params: AnalyticsParams): Promise<AnalyticsData> {
    try {
      const videos = await this.fetchVideos()

      // Filter to the requested date range
      const startMs = params.startDate.getTime()
      const endMs = params.endDate.getTime()
      const filtered = videos.filter((v) => {
        const ms = v.create_time * 1000
        return ms >= startMs && ms <= endMs
      })

      // Fall back to all videos if none match the range (e.g. account has old content only)
      const source = filtered.length > 0 ? filtered : videos

      const totals = source.reduce(
        (acc, v) => ({
          likes:    acc.likes    + (v.like_count    || 0),
          comments: acc.comments + (v.comment_count || 0),
          shares:   acc.shares   + (v.share_count   || 0),
          views:    acc.views    + (v.view_count     || 0),
        }),
        { likes: 0, comments: 0, shares: 0, views: 0 }
      )

      return {
        platform: "tiktok",
        period: { start: params.startDate, end: params.endDate },
        metrics: {
          likes:       totals.likes,
          comments:    totals.comments,
          shares:      totals.shares,
          reach:       totals.views,   // TikTok exposes view_count; use as reach proxy
          impressions: totals.views,
          views:       totals.views,
          engagement:  totals.likes + totals.comments + totals.shares,
        },
      }
    } catch (error) {
      console.warn("TikTok getAnalytics failed:", error)
      return this.emptyAnalytics(params)
    }
  }

  // -------------------------------------------------------------------------
  // fetchPagePosts — maps TikTok videos to the shared FacebookPagePost shape
  // so the generic sync route can upsert them into posts / post_stats.
  // Scope: video.list
  // -------------------------------------------------------------------------
  async fetchPagePosts(): Promise<FacebookPagePost[]> {
    try {
      const videos = await this.fetchVideos()
      return videos.map((v) => ({
        externalId:   v.id,
        message:      v.title || "",
        createdTime:  new Date(v.create_time * 1000).toISOString(),
        fullPicture:  v.cover_image_url || undefined,
        reactions:    v.like_count    || 0,
        comments:     v.comment_count || 0,
        shares:       v.share_count   || 0,
        impressions:  v.view_count    || 0,   // view_count = impressions for TikTok
        reach:        v.view_count    || 0,
      }))
    } catch (error) {
      console.warn("TikTok fetchPagePosts failed:", error)
      return []
    }
  }

  private emptyAnalytics(params: AnalyticsParams): AnalyticsData {
    return {
      platform: "tiktok",
      period: { start: params.startDate, end: params.endDate },
      metrics: { likes: 0, comments: 0, shares: 0, reach: 0, impressions: 0, engagement: 0 },
    }
  }

  // -------------------------------------------------------------------------
  // fetchComments — TikTok v2 does not expose a public comments-read API for
  // third-party apps (comment management requires separate review).
  // Returns empty array gracefully.
  // -------------------------------------------------------------------------
  async fetchComments(_postId?: string): Promise<Comment[]> {
    return []
  }

  // -------------------------------------------------------------------------
  // fetchMessages — TikTok DM API is not available to third-party apps.
  // Returns empty array gracefully.
  // -------------------------------------------------------------------------
  async fetchMessages(): Promise<Message[]> {
    return []
  }

  // -------------------------------------------------------------------------
  // replyToComment — not supported in TikTok v2 public API
  // -------------------------------------------------------------------------
  async replyToComment(_commentId: string, _content: string): Promise<void> {
    throw new Error("TikTok comment replies are not supported via the public API")
  }

  // -------------------------------------------------------------------------
  // sendMessage — not supported in TikTok v2 public API
  // -------------------------------------------------------------------------
  async sendMessage(_recipientId: string, _content: string): Promise<void> {
    throw new Error("TikTok direct messages are not supported via the public API")
  }

  // -------------------------------------------------------------------------
  // disconnect — revoke token
  // POST /v2/oauth/revoke/
  // -------------------------------------------------------------------------
  async disconnect(): Promise<void> {
    const clientKey = process.env.NEXT_PUBLIC_TIKTOK_CLIENT_KEY
    const clientSecret = process.env.TIKTOK_CLIENT_SECRET
    if (!clientKey || !clientSecret) {
      throw new Error("TikTok credentials not configured")
    }
    const res = await fetch(`${TIKTOK_API_BASE}/oauth/revoke/`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        token: this.accessToken,
      }).toString(),
    })
    const data = await res.json()
    if (data.error && data.error.code !== "ok") {
      throw new Error(data.error.message || "Failed to revoke TikTok token")
    }
  }
}
