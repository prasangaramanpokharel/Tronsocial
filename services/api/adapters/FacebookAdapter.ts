import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"
import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"
import { createHmac } from "crypto"

const GRAPH_API_VERSION = "v18.0"
const GRAPH_API_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`

export class FacebookAdapter implements ISocialPlatformAdapter {
  private accessToken: string
  private pageId?: string
  private accountId: string
  private appSecret: string

  constructor(accessToken: string, accountId: string, pageId?: string) {
    this.accessToken = accessToken
    this.accountId = accountId
    this.pageId = pageId
    this.appSecret = process.env.FACEBOOK_APP_SECRET || ""
  }

  /**
   * Generates appsecret_proof for server-side Graph API calls.
   * Required when "Require App Secret" is enabled in the Facebook app settings.
   */
  private get appSecretProof(): string {
    if (!this.appSecret) return ""
    return createHmac("sha256", this.appSecret).update(this.accessToken).digest("hex")
  }

  /** Appends access_token and appsecret_proof to a query string */
  private authParams(extra = ""): string {
    const proof = this.appSecretProof
    return `access_token=${this.accessToken}${proof ? `&appsecret_proof=${proof}` : ""}${extra}`
  }

  async fetchProfile(): Promise<Profile> {
    try {
      const fields = "id,name,picture,followers_count"
      const endpoint = this.pageId
        ? `${GRAPH_API_BASE}/${this.pageId}?fields=${fields}&${this.authParams()}`
        : `${GRAPH_API_BASE}/me?fields=${fields}&${this.authParams()}`

      const response = await fetch(endpoint)
      const data = await response.json()

      if (data.error) throw new Error(data.error.message)

      return {
        id: data.id,
        platform: "facebook",
        username: `@${data.name.toLowerCase().replace(/\s+/g, "")}`,
        displayName: data.name,
        avatarUrl: data.picture?.data?.url,
        followersCount: data.followers_count || 0,
        isConnected: true,
        accessToken: this.accessToken,
      }
    } catch (error) {
      console.error("Facebook fetchProfile error:", error)
      throw error
    }
  }

  async schedulePost(post: PostData): Promise<PostResponse> {
    try {
      if (!this.pageId) {
        throw new Error("No Facebook Page ID found. Please reconnect your Facebook account.")
      }

      const isScheduled = post.scheduledAt && new Date(post.scheduledAt) > new Date()
      const scheduledUnix = isScheduled ? Math.floor(new Date(post.scheduledAt!).getTime() / 1000) : undefined

      // Determine if we have media and what type
      const mediaUrl = post.mediaUrls?.[0]
      const isVideo = mediaUrl && /\.(mp4|mov|avi|mkv|webm)$/i.test(mediaUrl)
      const isImage = mediaUrl && /\.(jpg|jpeg|png|gif|webp)$/i.test(mediaUrl)

      let data: any

      if (isVideo) {
        // ── Video post → POST /{page-id}/videos (multipart binary upload) ──
        const videoRes = await fetch(mediaUrl)
        if (!videoRes.ok) {
          throw new Error(`Failed to read video file for Facebook upload: ${videoRes.statusText}`)
        }
        const videoBlob = await videoRes.blob()

        const form = new FormData()
        form.append("source", videoBlob, "video.mp4")
        form.append("description", post.content)
        form.append("access_token", this.accessToken)
        form.append("appsecret_proof", this.appSecretProof)
        if (isScheduled) {
          form.append("published", "false")
          form.append("scheduled_publish_time", String(scheduledUnix))
        }

        const res = await fetch(`${GRAPH_API_BASE}/${this.pageId}/videos`, {
          method: "POST",
          body: form,
        })
        data = await res.json()
        if (data.error) throw new Error(data.error.message)

      } else if (isImage) {
        // ── Single image post → POST /{page-id}/photos (multipart binary upload) ──
        const imgRes = await fetch(mediaUrl)
        if (!imgRes.ok) {
          throw new Error(`Failed to read image file for Facebook upload: ${imgRes.statusText}`)
        }
        const imgBlob = await imgRes.blob()

        const form = new FormData()
        form.append("source", imgBlob, "photo.jpg")
        form.append("caption", post.content)
        form.append("access_token", this.accessToken)
        form.append("appsecret_proof", this.appSecretProof)
        if (isScheduled) {
          form.append("published", "false")
          form.append("scheduled_publish_time", String(scheduledUnix))
        }

        const res = await fetch(`${GRAPH_API_BASE}/${this.pageId}/photos`, {
          method: "POST",
          body: form,
        })
        data = await res.json()
        if (data.error) throw new Error(data.error.message)

      } else {
        // ── Text-only post → POST /{page-id}/feed ──
        const body: Record<string, any> = {
          message: post.content,
          access_token: this.accessToken,
          appsecret_proof: this.appSecretProof,
        }
        if (isScheduled) {
          body.published = false
          body.scheduled_publish_time = scheduledUnix
        }

        const res = await fetch(`${GRAPH_API_BASE}/${this.pageId}/feed`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
        data = await res.json()
        if (data.error) throw new Error(data.error.message)
      }

      return {
        id: post.id || `fb_post_${Date.now()}`,
        platform: "facebook",
        accountId: this.accountId,
        status: isScheduled ? "scheduled" : "published",
        externalId: data.id,
      }
    } catch (error) {
      console.error("Facebook schedulePost error:", error)
      throw error
    }
  }

  async getAnalytics(params: AnalyticsParams): Promise<AnalyticsData> {
    try {
      if (!this.pageId) throw new Error("Page ID required for analytics")

      const metrics = "page_impressions,page_engaged_users,page_post_engagements,page_fans"
      const endpoint = `${GRAPH_API_BASE}/${this.pageId}/insights?metric=${metrics}&${this.authParams()}`

      const response = await fetch(endpoint)
      const data = await response.json()
      if (data.error) throw new Error(data.error.message)

      const insights = data.data || []
      const metricsData: Record<string, number> = {}

      insights.forEach((insight: { name: string; values?: { value: number }[] }) => {
        const latestValue = insight.values?.[insight.values.length - 1]?.value || 0
        metricsData[insight.name] = latestValue
      })

      return {
        platform: "facebook",
        period: { start: params.startDate, end: params.endDate },
        metrics: {
          likes: metricsData.page_fans || 0,
          comments: 0,
          shares: 0,
          reach: metricsData.page_engaged_users || 0,
          impressions: metricsData.page_impressions || 0,
          engagement: metricsData.page_post_engagements || 0,
        },
        trends: [],
      }
    } catch (error) {
      console.error("Facebook getAnalytics error:", error)
      throw error
    }
  }

  async fetchComments(postId?: string): Promise<Comment[]> {
    try {
      if (!postId) throw new Error("Post ID required to fetch comments")

      const endpoint = `${GRAPH_API_BASE}/${postId}/comments?fields=id,from,message,created_time&${this.authParams()}`
      const response = await fetch(endpoint)
      const data = await response.json()

      return (data.data || []).map((comment: { id: string; from: { id: string; name: string }; message: string; created_time: string }) => ({
        id: comment.id,
        platform: "facebook" as const,
        postId: postId,
        author: comment.from.name,
        authorAvatar: `https://graph.facebook.com/${comment.from.id}/picture?type=square`,
        content: comment.message,
        timestamp: new Date(comment.created_time),
        isRead: false,
      }))
    } catch (error) {
      console.error("Facebook fetchComments error:", error)
      throw error
    }
  }

  async fetchMessages(): Promise<Message[]> {
    try {
      if (!this.pageId) throw new Error("Page ID required for messages")

      const endpoint = `${GRAPH_API_BASE}/${this.pageId}/conversations?fields=messages{message,from,created_time}&${this.authParams()}`
      const response = await fetch(endpoint)
      const data = await response.json()

      const messages: Message[] = []

      ;(data.data || []).forEach((conversation: { messages?: { data?: { id: string; from?: { id: string; name: string }; message: string; created_time: string }[] } }) => {
        conversation.messages?.data?.forEach((msg) => {
          messages.push({
            id: msg.id,
            platform: "facebook" as const,
            sender: msg.from?.name || "Unknown",
            senderAvatar: msg.from?.id ? `https://graph.facebook.com/${msg.from.id}/picture?type=square` : undefined,
            content: msg.message,
            timestamp: new Date(msg.created_time),
            isRead: false,
          })
        })
      })

      return messages
    } catch (error) {
      console.error("Facebook fetchMessages error:", error)
      throw error
    }
  }

  async replyToComment(commentId: string, content: string): Promise<void> {
    try {
      const endpoint = `${GRAPH_API_BASE}/${commentId}/comments`

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: content,
          access_token: this.accessToken,
          appsecret_proof: this.appSecretProof,
        }),
      })

      const data = await response.json()
      if (data.error) throw new Error(data.error.message)
    } catch (error) {
      console.error("Facebook replyToComment error:", error)
      throw error
    }
  }

  async sendMessage(recipientId: string, content: string): Promise<void> {
    try {
      if (!this.pageId) throw new Error("Page ID required to send messages")

      const endpoint = `${GRAPH_API_BASE}/${this.pageId}/messages`

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipient: { id: recipientId },
          message: { text: content },
          access_token: this.accessToken,
          appsecret_proof: this.appSecretProof,
        }),
      })

      const data = await response.json()
      if (data.error) throw new Error(data.error.message)
    } catch (error) {
      console.error("Facebook sendMessage error:", error)
      throw error
    }
  }

  async disconnect(): Promise<void> {
    this.accessToken = ""
  }
}
