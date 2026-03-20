import { ISocialPlatformAdapter } from "./socialPlatformAdapter"
import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"
import type { FacebookPagePost } from "./facebookAdapter"

const TIKTOK_API_BASE = "https://open.tiktokapis.com/v2"
const MIN_CHUNK_SIZE = 5 * 1024 * 1024
const MAX_CHUNK_SIZE = 64 * 1024 * 1024
const POLL_INTERVAL_MS = 3000
const POLL_MAX_ATTEMPTS = 40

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

function resolveUrl(url: string): string {
  return url.startsWith("/") ? `${process.env.NEXT_PUBLIC_APP_URL}${url}` : url
}

function calcChunkPlan(totalSize: number): { chunkSize: number; totalChunkCount: number } {
  if (totalSize <= MIN_CHUNK_SIZE) {
    return { chunkSize: totalSize, totalChunkCount: 1 }
  }
  const chunkSize = Math.min(MAX_CHUNK_SIZE, Math.max(MIN_CHUNK_SIZE, 10 * 1024 * 1024))
  // Use Math.ceil to ensure we don't lose any bytes
  const totalChunkCount = Math.ceil(totalSize / chunkSize)
  return { chunkSize, totalChunkCount: Math.max(1, totalChunkCount) }
}

function isVideoUrl(url: string): boolean {
  return /\.(mp4|mov|webm|avi|mkv)(\?|$)/i.test(url)
}

function isImageUrl(url: string): boolean {
  return /\.(jpg|jpeg|png|webp)(\?|$)/i.test(url)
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
    const res = await fetch(
      `${TIKTOK_API_BASE}/user/info/?fields=${fields}`,
      { headers: { Authorization: `Bearer ${this.accessToken}` } }
    )
    const data = await res.json()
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

  private async fetchMediaBuffer(url: string): Promise<{ buffer: Buffer; mimeType: string; size: number }> {
    const res = await fetch(resolveUrl(url))
    
    if (!res.ok) {
      throw new Error(`Failed to fetch video URL (${res.status}): ${url}`)
    }
    
    const contentType = res.headers.get("content-type") || ""
    
    // If URL returned HTML, it's a redirect/error page — not a video
    if (contentType.includes("text/html")) {
      throw new Error(
        `Video URL returned HTML instead of video. URL may be expired, behind auth, or wrong. URL: ${url}`
      )
    }
    
    const arrayBuffer = await res.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    
    // Check if buffer is too small (likely an error page)
    if (buffer.length < 10_000) {
      throw new Error(
        `Video buffer too small (${buffer.length} bytes) — likely not a real video file`
      )
    }
    
    const validMimeTypes = ["video/mp4", "video/quicktime", "video/webm", "video/x-msvideo", "video/mpeg"]
    let mimeType = validMimeTypes.find((m) => contentType.includes(m)) || "video/mp4"
    
    // Validate TikTok supported video formats
    const supportedVideoTypes = [
      "video/mp4", 
      "video/mpeg", 
      "video/mov", 
      "video/avi", 
      "video/flv", 
      "video/webm", 
      "video/m4v"
    ]
    
    if (isVideoUrl(url) && !supportedVideoTypes.includes(mimeType)) {
      console.warn(`TikTok: Potentially unsupported video format: ${mimeType}, converting to video/mp4`)
      // Force MP4 for better compatibility
      mimeType = "video/mp4"
    }
    
    console.log(`TikTok: Successfully fetched video - size: ${buffer.length}, contentType: ${contentType}, mimeType: ${mimeType}`)
    
    return { buffer, mimeType, size: buffer.byteLength }
  }

  private async uploadChunked(
    uploadUrl: string,
    buffer: Buffer,
    mimeType: string,
    chunkSize: number,
    totalChunkCount: number
  ): Promise<void> {
    const totalSize = buffer.byteLength

    for (let i = 0; i < totalChunkCount; i++) {
      const start = i * chunkSize
      const end = i === totalChunkCount - 1 ? totalSize : start + chunkSize
      const chunk = new Uint8Array(buffer.buffer, buffer.byteOffset + start, end - start)
      const isLast = i === totalChunkCount - 1

      // TikTok expects application/octet-stream for chunked uploads
      const res = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Length": String(chunk.byteLength),
          "Content-Range": `bytes ${start}-${end - 1}/${totalSize}`,
        },
        body: chunk as BodyInit,
      })

      if (isLast) {
        if (res.status !== 201) {
          const body = await res.text().catch(() => "")
          throw new Error(`TikTok final chunk failed (${res.status}): ${body}`)
        }
      } else {
        if (res.status !== 206) {
          const body = await res.text().catch(() => "")
          throw new Error(`TikTok chunk ${i + 1}/${totalChunkCount} failed (${res.status}): ${body}`)
        }
      }
    }
  }

  private async pollPostStatus(publishId: string): Promise<TikTokPostStatus> {
    for (let attempt = 0; attempt < POLL_MAX_ATTEMPTS; attempt++) {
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

  async schedulePost(post: PostData): Promise<PostResponse> {
    const mediaUrls = post.mediaUrls ?? []
    const images = mediaUrls.filter((u) => isImageUrl(u))
    const video = mediaUrls.find((u) => isVideoUrl(u))

    if (images.length > 0 && !video) {
      return this.schedulePhotoPost(post, images)
    }
    if (video) {
      return this.scheduleVideoPost(post, video)
    }
    throw new Error("TikTok requires at least one image or video to post")
  }

  private async scheduleVideoPost(post: PostData, videoUrl: string): Promise<PostResponse> {
    console.log(`TikTok: Starting video post - URL: ${videoUrl}`)
    
    // First, try the PULL_FROM_URL method (recommended)
    try {
      return await this.scheduleVideoPostPullFromUrl(post, videoUrl)
    } catch (pullError) {
      console.warn(`TikTok: PULL_FROM_URL failed, falling back to chunked upload:`, pullError)
      
      // Fallback to chunked upload method
      return await this.scheduleVideoPostChunkedUpload(post, videoUrl)
    }
  }

  private async scheduleVideoPostPullFromUrl(post: PostData, videoUrl: string): Promise<PostResponse> {
    const creatorInfo = await this.queryCreatorInfo()
    const privacyLevel = creatorInfo.privacy_level_options?.[0] ?? "SELF_ONLY"

    const initRes = await fetch(`${TIKTOK_API_BASE}/post/publish/video/init/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        post_info: {
          title: (post.content || "").slice(0, 150),
          privacy_level: privacyLevel,
          disable_duet: creatorInfo.duet_disabled ?? false,
          disable_comment: creatorInfo.comment_disabled ?? false,
          disable_stitch: creatorInfo.stitch_disabled ?? false,
          video_cover_timestamp_ms: 1000,
        },
        source_info: {
          source: "PULL_FROM_URL",    // TikTok pulls from your URL directly
          video_url: resolveUrl(videoUrl),
        },
      }),
    })

    const initData = await initRes.json()
    if (initData.error && initData.error.code !== "ok") {
      throw new Error(initData.error.message || "PULL_FROM_URL init failed")
    }

    const publishId = initData.data?.publish_id
    if (!publishId) {
      throw new Error("TikTok did not return publish_id for PULL_FROM_URL")
    }

    console.log(`TikTok: PULL_FROM_URL method succeeded with publish_id: ${publishId}`)

    return {
      id: publishId,
      platform: "tiktok" as const,
      accountId: this.accountId,
      status: "published",
      externalId: publishId,
    }
  }

  private async scheduleVideoPostChunkedUpload(post: PostData, videoUrl: string): Promise<PostResponse> {
    const { buffer, mimeType, size } = await this.fetchMediaBuffer(videoUrl)
    const { chunkSize, totalChunkCount } = calcChunkPlan(size)

    let usedInboxFallback = false
    let publishId: string
    let uploadUrl: string

    try {
      const creatorInfo = await this.queryCreatorInfo()
      const privacyLevel = creatorInfo.privacy_level_options?.[0] ?? "SELF_ONLY"

      const initRes = await fetch(`${TIKTOK_API_BASE}/post/publish/video/init/`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json; charset=UTF-8",
        },
        body: JSON.stringify({
          post_info: {
            title: (post.content || "").slice(0, 150),
            privacy_level: privacyLevel,
            disable_duet: creatorInfo.duet_disabled ?? false,
            disable_comment: creatorInfo.comment_disabled ?? false,
            disable_stitch: creatorInfo.stitch_disabled ?? false,
            video_cover_timestamp_ms: 1000,
          },
          source_info: {
            source: "FILE_UPLOAD",
            video_size: size,
            chunk_size: chunkSize,
            total_chunk_count: totalChunkCount,
          },
        }),
      })
      const initData = await initRes.json()
      if (initData.error && initData.error.code !== "ok") {
        throw new Error(initData.error.message || "Direct post init failed")
      }
      publishId = initData.data?.publish_id
      uploadUrl = initData.data?.upload_url
    } catch {
      usedInboxFallback = true

      const inboxRes = await fetch(`${TIKTOK_API_BASE}/post/publish/inbox/video/init/`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json; charset=UTF-8",
        },
        body: JSON.stringify({
          source_info: {
            source: "FILE_UPLOAD",
            video_size: size,
            chunk_size: chunkSize,
            total_chunk_count: totalChunkCount,
          },
        }),
      })
      const inboxData = await inboxRes.json()
      if (inboxData.error && inboxData.error.code !== "ok") {
        throw new Error(inboxData.error.message || "Inbox upload init failed")
      }
      publishId = inboxData.data?.publish_id
      uploadUrl = inboxData.data?.upload_url
    }

    if (!publishId || !uploadUrl) {
      throw new Error("TikTok did not return publish_id or upload_url")
    }

    console.log(`TikTok upload starting: size=${size}, chunks=${totalChunkCount}, mimeType=${mimeType}`)
    
    try {
      await this.uploadChunked(uploadUrl, buffer, mimeType, chunkSize, totalChunkCount)
    } catch (error) {
      console.error("TikTok upload failed:", error)
      throw new Error(`TikTok upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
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

    const externalPostId = finalStatus.publicaly_available_post_id?.[0] ?? publishId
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
    const resolvedUrls = imageUrls.slice(0, 35).map(resolveUrl)

    const initRes = await fetch(`${TIKTOK_API_BASE}/post/publish/content/init/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        post_info: {
          title: (post.content || "").slice(0, 90),
          privacy_level: privacyLevel,
          disable_comment: creatorInfo.comment_disabled ?? false,
          auto_add_music: true,
        },
        source_info: {
          source: "PULL_FROM_URL",
          photo_cover_index: 0,
          photo_images: resolvedUrls,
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
    if (!publishId) throw new Error("TikTok did not return a publish_id for photo post")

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
    video_description?: string
    create_time: number
    cover_image_url?: string
    like_count: number
    comment_count: number
    share_count: number
    view_count: number
  }>> {
    const fields = "id,title,video_description,create_time,cover_image_url,like_count,comment_count,share_count,view_count"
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
        externalId:  v.id,
        message:     v.title || v.video_description || "",
        createdTime: new Date(v.create_time * 1000).toISOString(),
        fullPicture: v.cover_image_url || undefined,
        reactions:   v.like_count    || 0,
        comments:    v.comment_count || 0,
        shares:      v.share_count   || 0,
        impressions: v.view_count    || 0,
        reach:       v.view_count    || 0,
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
    if (!clientKey || !clientSecret) throw new Error("TikTok credentials not configured")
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
