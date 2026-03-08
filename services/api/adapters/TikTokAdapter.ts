import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"
import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"
import type { FacebookPagePost } from "./FacebookAdapter"

const TIKTOK_API_BASE = "https://open.tiktokapis.com/v2"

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
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
    }
    throw new Error("TikTok post status polling timed out")
  }

  private isImageUrl(url: string): boolean {
    return /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(url)
  }

  async schedulePost(post: PostData): Promise<PostResponse> {
    const mediaUrls = post.mediaUrls ?? []
    const imageUrls = mediaUrls.filter((u) => this.isImageUrl(u))
    const videoUrl = mediaUrls.find((u) => !this.isImageUrl(u))

    if (imageUrls.length > 0 && !videoUrl) {
      return this.schedulePhotoPost(post, imageUrls)
    }

    if (!videoUrl) {
      throw new Error("TikTok requires at least one image or video to post")
    }

    let publishId: string
    let usedInboxFallback = false

    try {
      const creatorInfo = await this.queryCreatorInfo()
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
      void directPostError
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
        error: finalStatus.fail_reason || "TikTok post failed",
      }
    }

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

  private async schedulePhotoPost(post: PostData, imageUrls: string[]): Promise<PostResponse> {
    let creatorInfo: TikTokCreatorInfo
    try {
      creatorInfo = await this.queryCreatorInfo()
    } catch {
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

  private async fetchVideos(): Promise<Array<{
    id: string
    title: string
    create_time: number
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

  async getAnalytics(params: AnalyticsParams): Promise<AnalyticsData> {
    try {
      const videos = await this.fetchVideos()

      const startMs = params.startDate.getTime()
      const endMs = params.endDate.getTime()
      const filtered = videos.filter((v) => {
        const ms = v.create_time * 1000
        return ms >= startMs && ms <= endMs
      })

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
          reach:       totals.views,
          impressions: totals.views,
          views:       totals.views,
          engagement:  totals.likes + totals.comments + totals.shares,
        },
      }
    } catch {
      return this.emptyAnalytics(params)
    }
  }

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
        impressions:  v.view_count    || 0,
        reach:        v.view_count    || 0,
      }))
    } catch {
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

  async fetchComments(_postId?: string): Promise<Comment[]> {
    return []
  }

  async fetchMessages(): Promise<Message[]> {
    return []
  }

  async replyToComment(_commentId: string, _content: string): Promise<void> {
    throw new Error("TikTok comment replies are not supported via the public API")
  }

  async sendMessage(_recipientId: string, _content: string): Promise<void> {
    throw new Error("TikTok direct messages are not supported via the public API")
  }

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
