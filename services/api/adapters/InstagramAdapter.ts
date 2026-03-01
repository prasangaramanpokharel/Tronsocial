import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"
import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"
import { createHmac } from "crypto"

const GRAPH_API_VERSION = "v18.0"
const GRAPH_API_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`

/**
 * Instagram Platform Adapter
 *
 * Uses the Instagram Graph API (accessed via Facebook Graph API).
 * Requires a Facebook Page Access Token linked to the Instagram Business/Creator account.
 *
 * ⚠️  Media URLs must be publicly accessible. localhost URLs will not work for
 *     image/video posts. Use ngrok or deploy to a public server during development.
 */
export class InstagramAdapter implements ISocialPlatformAdapter {
  private accessToken: string   // Page access token
  private igUserId: string      // Instagram Business Account ID
  private accountId: string
  private appSecret: string

  constructor(accessToken: string, accountId: string, igUserId?: string) {
    this.accessToken = accessToken
    this.accountId = accountId || `ig_${Date.now()}`
    // igUserId is the part after "instagram_"
    this.igUserId = accountId?.startsWith("instagram_")
      ? accountId.replace("instagram_", "")
      : accountId || ""
    this.appSecret = process.env.FACEBOOK_APP_SECRET || ""
  }

  private get appSecretProof(): string {
    if (!this.appSecret) return ""
    return createHmac("sha256", this.appSecret).update(this.accessToken).digest("hex")
  }

  private authParams(extra = ""): string {
    const proof = this.appSecretProof
    return `access_token=${this.accessToken}${proof ? `&appsecret_proof=${proof}` : ""}${extra}`
  }

  // ─── fetchProfile ──────────────────────────────────────────────────────────

  async fetchProfile(): Promise<Profile> {
    const res = await fetch(
      `${GRAPH_API_BASE}/${this.igUserId}` +
        `?fields=id,name,username,profile_picture_url,followers_count` +
        `&${this.authParams()}`
    )
    const data = await res.json()

    if (data.error) {
      throw new Error(`Instagram API error (fetchProfile): ${data.error.message}`)
    }

    return {
      id: data.id,
      platform: "instagram",
      username: `@${data.username || data.name}`,
      displayName: data.name,
      avatarUrl: data.profile_picture_url || undefined,
      followersCount: data.followers_count || 0,
      isConnected: true,
      accessToken: this.accessToken,
    }
  }

  // ─── schedulePost ─────────────────────────────────────────────────────────
  //
  // Two-step Instagram Content Publishing API:
  //   Step 1: POST /{ig-user-id}/media          → get creation_id (container)
  //   Step 2: POST /{ig-user-id}/media_publish  → publish the container
  //
  // ⚠️  image_url / video_url must be publicly accessible.
  //     localhost:3000 URLs will fail. Use ngrok or deploy publicly for dev.

  async schedulePost(post: PostData): Promise<PostResponse> {
    if (!this.igUserId) {
      throw new Error("No Instagram User ID found. Please reconnect your Instagram account.")
    }

    const mediaUrl = post.mediaUrls?.[0]
    const isVideo = mediaUrl && /\.(mp4|mov|avi|mkv|webm)$/i.test(mediaUrl)
    const isScheduled = post.scheduledAt && new Date(post.scheduledAt) > new Date()
    const scheduledUnix = isScheduled
      ? Math.floor(new Date(post.scheduledAt!).getTime() / 1000)
      : undefined

    // ── Step 1: Create media container ──────────────────────────────────────
    const containerParams: Record<string, string> = {
      caption: post.content,
      access_token: this.accessToken,
      ...(this.appSecretProof ? { appsecret_proof: this.appSecretProof } : {}),
    }

    if (isVideo) {
      containerParams.media_type = "REELS"
      containerParams.video_url = mediaUrl
      containerParams.share_to_feed = "true"
    } else if (mediaUrl) {
      containerParams.image_url = mediaUrl
    }

    if (isScheduled) {
      containerParams.published = "false"
      containerParams.scheduled_publish_time = String(scheduledUnix)
    }

    const containerRes = await fetch(`${GRAPH_API_BASE}/${this.igUserId}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(containerParams),
    })
    const containerData = await containerRes.json()

    if (containerData.error) {
      throw new Error(`Instagram API error (create container): ${containerData.error.message}`)
    }

    const creationId: string = containerData.id

    // ── For videos: poll until container status is FINISHED ─────────────────
    if (isVideo) {
      await this.waitForContainerReady(creationId)
    }

    // ── Scheduled posts: return without publishing ────────────────────────
    if (isScheduled) {
      return {
        id: `ig_scheduled_${creationId}`,
        platform: "instagram",
        accountId: this.accountId,
        status: "scheduled",
        externalId: creationId,
      }
    }

    // ── Step 2: Publish the container ────────────────────────────────────────
    const publishRes = await fetch(`${GRAPH_API_BASE}/${this.igUserId}/media_publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        creation_id: creationId,
        access_token: this.accessToken,
        ...(this.appSecretProof ? { appsecret_proof: this.appSecretProof } : {}),
      }),
    })
    const publishData = await publishRes.json()

    if (publishData.error) {
      throw new Error(`Instagram API error (publish container): ${publishData.error.message}`)
    }

    return {
      id: `ig_post_${publishData.id}`,
      platform: "instagram",
      accountId: this.accountId,
      status: "published",
      externalId: publishData.id,
    }
  }

  /**
   * Polls the container status until FINISHED or ERROR (max 2 min).
   * Instagram video processing typically takes 10–60 seconds.
   */
  private async waitForContainerReady(
    creationId: string,
    maxWaitMs = 120_000,
    intervalMs = 5_000
  ): Promise<void> {
    const deadline = Date.now() + maxWaitMs
    while (Date.now() < deadline) {
      await new Promise(r => setTimeout(r, intervalMs))
      const res = await fetch(
        `${GRAPH_API_BASE}/${creationId}?fields=status_code&${this.authParams()}`
      )
      const data = await res.json()
      if (data.error) throw new Error(`Instagram container status error: ${data.error.message}`)
      if (data.status_code === "FINISHED") return
      if (data.status_code === "ERROR") throw new Error("Instagram video container processing failed.")
    }
    throw new Error("Instagram video container processing timed out after 2 minutes.")
  }

  // ─── getAnalytics ─────────────────────────────────────────────────────────

  async getAnalytics(params: AnalyticsParams): Promise<AnalyticsData> {
    const since = Math.floor(params.startDate.getTime() / 1000)
    const until = Math.floor(params.endDate.getTime() / 1000)
    const metrics = "impressions,reach,profile_views,follower_count"

    const res = await fetch(
      `${GRAPH_API_BASE}/${this.igUserId}/insights` +
        `?metric=${metrics}&period=day&since=${since}&until=${until}` +
        `&${this.authParams()}`
    )
    const data = await res.json()

    if (data.error) {
      throw new Error(`Instagram API error (analytics): ${data.error.message}`)
    }

    const metricsMap: Record<string, number> = {}
    for (const insight of data.data || []) {
      const latest = insight.values?.[insight.values.length - 1]?.value ?? 0
      metricsMap[insight.name] = typeof latest === "number" ? latest : 0
    }

    const impressionsSeries =
      data.data?.find((d: any) => d.name === "impressions")?.values || []
    const trends = impressionsSeries.slice(-7).map((v: any) => ({
      date: v.end_time?.split("T")[0] || "",
      value: v.value || 0,
    }))

    return {
      platform: "instagram",
      period: { start: params.startDate, end: params.endDate },
      metrics: {
        likes: 0,
        comments: 0,
        shares: 0,
        reach: metricsMap.reach || 0,
        impressions: metricsMap.impressions || 0,
        engagement: metricsMap.profile_views || 0,
      },
      trends,
    }
  }

  // ─── fetchComments ────────────────────────────────────────────────────────

  async fetchComments(postId?: string): Promise<Comment[]> {
    if (!postId) return []

    const res = await fetch(
      `${GRAPH_API_BASE}/${postId}/comments` +
        `?fields=id,username,text,timestamp` +
        `&${this.authParams()}`
    )
    const data = await res.json()

    if (data.error) {
      throw new Error(`Instagram API error (fetchComments): ${data.error.message}`)
    }

    return (data.data || []).map((c: any) => ({
      id: c.id,
      platform: "instagram" as const,
      postId: postId,
      author: c.username || "Unknown",
      authorAvatar: undefined,
      content: c.text,
      timestamp: new Date(c.timestamp),
      isRead: false,
    }))
  }

  // ─── fetchMessages ────────────────────────────────────────────────────────
  // Requires instagram_manage_messages (advanced access). Returns empty for now.

  async fetchMessages(): Promise<Message[]> {
    return []
  }

  // ─── replyToComment ───────────────────────────────────────────────────────

  async replyToComment(commentId: string, content: string): Promise<void> {
    const res = await fetch(`${GRAPH_API_BASE}/${commentId}/replies`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: content,
        access_token: this.accessToken,
        ...(this.appSecretProof ? { appsecret_proof: this.appSecretProof } : {}),
      }),
    })
    const data = await res.json()
    if (data.error) {
      throw new Error(`Instagram API error (replyToComment): ${data.error.message}`)
    }
  }

  // ─── sendMessage ──────────────────────────────────────────────────────────
  // Requires instagram_manage_messages (restricted). Not implemented.

  async sendMessage(_recipientId: string, _content: string): Promise<void> {
    throw new Error(
      "Instagram direct messaging requires instagram_manage_messages (advanced access). " +
        "Apply for it in the Meta App Dashboard."
    )
  }

  async disconnect(): Promise<void> {
    this.accessToken = ""
  }
}
    this.accessToken = ""
  }
}
