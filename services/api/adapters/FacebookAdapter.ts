import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"
import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message, ThreadMessage } from "@/types/social"
import { createHmac } from "crypto"
import { readFile } from "fs/promises"
import { join } from "path"

const GRAPH_API_VERSION = "v18.0"
const GRAPH_API_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`

export interface FacebookPagePost {
  externalId: string
  message: string
  createdTime: string
  fullPicture?: string
  reactions: number
  comments: number
  shares: number
  impressions: number
  reach: number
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

      const isScheduledFuture = post.scheduledAt && new Date(post.scheduledAt) > new Date()

      if (isScheduledFuture) {
        return {
          id: post.id || `fb_scheduled_${Date.now()}`,
          platform: "facebook",
          accountId: this.accountId,
          status: "scheduled",
          externalId: undefined,
        }
      }

      const mediaUrls = post.mediaUrls ?? []
      const firstMedia = mediaUrls[0]
      const isVideo = firstMedia && /\.(mp4|mov|avi|mkv|webm)$/i.test(firstMedia)
      const imageUrls = mediaUrls.filter((u) => /\.(jpg|jpeg|png|gif|webp)$/i.test(u))

      let data: any

      if (isVideo) {
        const filename = firstMedia.split("/").pop()!
        const filePath = join(process.cwd(), "public", "uploads", filename)
        const videoBuffer = await readFile(filePath)
        const videoBlob = new Blob([videoBuffer])

        const form = new FormData()
        form.append("source", videoBlob, "video.mp4")
        form.append("description", post.content)
        form.append("access_token", this.accessToken)
        form.append("appsecret_proof", this.appSecretProof)

        const res = await fetch(`${GRAPH_API_BASE}/${this.pageId}/videos`, {
          method: "POST",
          body: form,
        })
        data = await res.json()
        if (data.error) throw new Error(data.error.message)

      } else if (imageUrls.length > 1) {
        const photoIds: string[] = await Promise.all(
          imageUrls.map(async (imgUrl) => {
            const filename = imgUrl.split("/").pop()!
            const filePath = join(process.cwd(), "public", "uploads", filename)
            const imgBuffer = await readFile(filePath)
            const imgBlob = new Blob([imgBuffer])

            const form = new FormData()
            form.append("source", imgBlob, filename)
            form.append("published", "false")
            form.append("access_token", this.accessToken)
            form.append("appsecret_proof", this.appSecretProof)

            const res = await fetch(`${GRAPH_API_BASE}/${this.pageId}/photos`, {
              method: "POST",
              body: form,
            })
            const resData = await res.json()
            if (resData.error) throw new Error(resData.error.message)
            return resData.id as string
          })
        )

        const feedBody: Record<string, any> = {
          message: post.content,
          attached_media: photoIds.map((id) => ({ media_fbid: id })),
          access_token: this.accessToken,
          appsecret_proof: this.appSecretProof,
        }

        const res = await fetch(`${GRAPH_API_BASE}/${this.pageId}/feed`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(feedBody),
        })
        data = await res.json()
        if (data.error) throw new Error(data.error.message)

      } else if (imageUrls.length === 1) {
        const filename = imageUrls[0].split("/").pop()!
        const filePath = join(process.cwd(), "public", "uploads", filename)
        const imgBuffer = await readFile(filePath)
        const imgBlob = new Blob([imgBuffer])

        const form = new FormData()
        form.append("source", imgBlob, filename)
        form.append("caption", post.content)
        form.append("access_token", this.accessToken)
        form.append("appsecret_proof", this.appSecretProof)

        const res = await fetch(`${GRAPH_API_BASE}/${this.pageId}/photos`, {
          method: "POST",
          body: form,
        })
        data = await res.json()
        if (data.error) throw new Error(data.error.message)

      } else {
        const body: Record<string, any> = {
          message: post.content,
          access_token: this.accessToken,
          appsecret_proof: this.appSecretProof,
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
        status: "published",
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

      const since = Math.floor(params.startDate.getTime() / 1000)
      const until = Math.floor(params.endDate.getTime() / 1000)

      // Only use metrics that are valid for period=day and accept since/until.
      // page_fans / page_fan_adds / page_views_total / page_actions_post_reactions_total
      // are either deprecated or lifetime-only — do NOT include them here.
      const DAY_METRICS = [
        "page_impressions",
        "page_impressions_unique",
        "page_engaged_users",
        "page_post_engagements",
      ]

      const insightsUrl =
        `${GRAPH_API_BASE}/${this.pageId}/insights` +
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
        // non-fatal — fall back to post-level totals
      }

      // Get fan / follower count directly from the page object (not via insights)
      let fanCount = 0
      try {
        const pageRes = await fetch(
          `${GRAPH_API_BASE}/${this.pageId}?fields=fan_count,followers_count&${this.authParams()}`
        )
        const pageData = await pageRes.json()
        fanCount = pageData.fan_count || pageData.followers_count || 0
      } catch { /* non-fatal */ }

      // Fetch all page posts with reactions / comments / shares.
      // Non-fatal: if the page token lacks pages_read_engagement, returns [].
      let posts: FacebookPagePost[] = []
      try {
        posts = await this._fetchPagePostsRaw()
      } catch {
        // non-fatal — fall back to zero post-level metrics
      }
      const totalReactions    = posts.reduce((s, p) => s + p.reactions, 0)
      const totalComments     = posts.reduce((s, p) => s + p.comments, 0)
      const totalShares       = posts.reduce((s, p) => s + p.shares, 0)
      const totalImpressions  = posts.reduce((s, p) => s + p.impressions, 0)
      const totalReach        = posts.reduce((s, p) => s + p.reach, 0)

      return {
        platform: "facebook",
        period: { start: params.startDate, end: params.endDate },
        metrics: {
          likes:       totalReactions,
          comments:    totalComments,
          shares:      totalShares,
          reach:       totalReach   || metricsData.page_impressions_unique || 0,
          impressions: totalImpressions || metricsData.page_impressions    || 0,
          engagement:  metricsData.page_post_engagements || 0,
          views:       0,
        },
        trends: [],
      }
    } catch (error) {
      console.error("Facebook getAnalytics error:", error)
      throw error
    }
  }

  /**
   * Fetch all page posts with reactions / comments / shares.
   * Per-post impression/reach are fetched via a separate insights call per post
   * only when the total number of posts is small (≤50) to avoid rate limits.
   */
  private async _fetchPagePostsRaw(): Promise<FacebookPagePost[]> {
    if (!this.pageId) return []

    // Fetch feed with basic engagement fields — no nested insights (unreliable)
    const fields = [
      "id",
      "message",
      "story",
      "created_time",
      "full_picture",
      "reactions.summary(true)",
      "comments.summary(true)",
      "shares",
    ].join(",")

    const allPosts: FacebookPagePost[] = []
    let url: string | null =
      `${GRAPH_API_BASE}/${this.pageId}/feed?fields=${fields}&limit=100&${this.authParams()}`

    while (url) {
      const res: Response = await fetch(url)
      const data: any = await res.json()
      if (data.error) {
        const err = data.error
        // Code 10 / 200 = missing permission (pages_read_engagement).
        // Treat as non-fatal — caller receives an empty list.
        if (err.code === 10 || err.code === 200 ||
            (typeof err.message === "string" && err.message.toLowerCase().includes("permission"))) {
          console.warn("Facebook fetchPagePosts: missing pages_read_engagement permission. Re-connect the page to grant it.", err.message)
        } else {
          console.error("Facebook fetchPagePosts feed error:", err.message)
        }
        break
      }

      for (const post of (data.data ?? []) as any[]) {
        allPosts.push({
          externalId:  post.id,
          message:     post.message || post.story || "",
          createdTime: post.created_time,
          fullPicture: post.full_picture,
          reactions:   post.reactions?.summary?.total_count ?? 0,
          comments:    post.comments?.summary?.total_count ?? 0,
          shares:      post.shares?.count ?? 0,
          impressions: 0,   // populated below for small pages
          reach:       0,
        })
      }

      url = data.paging?.next ?? null
    }

    // For pages with ≤50 posts, enrich with per-post impressions & reach
    // to avoid excessive API calls on large pages
    if (allPosts.length > 0 && allPosts.length <= 50) {
      await Promise.all(
        allPosts.map(async (post) => {
          try {
            const insightsUrl =
              `${GRAPH_API_BASE}/${post.externalId}/insights` +
              `?metric=post_impressions,post_impressions_unique` +
              `&${this.authParams()}`
            const res = await fetch(insightsUrl)
            const data = await res.json()
            if (!data.error) {
              for (const insight of (data.data ?? []) as { name: string; values?: { value: number }[] }[]) {
                const val = insight.values?.[0]?.value ?? 0
                if (insight.name === "post_impressions") post.impressions = Number(val)
                if (insight.name === "post_impressions_unique") post.reach = Number(val)
              }
            }
          } catch { /* non-fatal */ }
        })
      )
    }

    return allPosts
  }

  /** Public method — returns all Facebook Page posts with per-post stats */
  async fetchPagePosts(): Promise<FacebookPagePost[]> {
    return this._fetchPagePostsRaw()
  }

  async fetchComments(postId?: string): Promise<Comment[]> {
    try {
      if (!postId) throw new Error("Post ID required to fetch comments")

      const endpoint = `${GRAPH_API_BASE}/${postId}/comments?fields=id,from,message,created_time&${this.authParams()}`
      const response = await fetch(endpoint)
      const data = await response.json()

      return (data.data || []).map((comment: { id: string; from: { id: string; name: string }; message: string; created_time: string }) => ({
        id: comment.id,
        accountId: this.accountId,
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

  private async resolveAvatarUrl(userId: string): Promise<string | undefined> {
    try {
      const url = `${GRAPH_API_BASE}/${userId}/picture?type=square&redirect=false&${this.authParams()}`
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
      `${GRAPH_API_BASE}/${this.pageId}/conversations` +
      `?fields=id,updated_time,participants,messages{id,message,from,created_time,attachments}` +
      `&limit=50&${this.authParams()}`
    const response = await fetch(endpoint)
    const data: any = await response.json()

    if (data.error) {
      const err = data.error
      if (err.code === 10 || err.code === 200 || (typeof err.message === "string" && err.message.toLowerCase().includes("permission"))) {
        throw new Error("pages_messaging permission required. Re-connect this Facebook page with messaging permissions.")
      }
      throw new Error(err.message || "Failed to fetch Facebook conversations")
    }

    const conversations = (data.data ?? []) as any[]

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
      `${GRAPH_API_BASE}/${conversationId}/messages` +
      `?fields=id,message,from,created_time,attachments` +
      `&limit=100&${this.authParams()}`
    const res = await fetch(endpoint)
    const data: any = await res.json()
    if (data.error) throw new Error(data.error.message || "Failed to fetch thread")

    const rawMsgs: {
      id: string
      from?: { id: string; name: string }
      message: string
      created_time: string
      attachments?: { data: { image_data?: { url: string }; file_url?: string }[] }
    }[] = (data.data ?? []).slice().reverse()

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

  async sendMessage(recipientId: string, content: string, attachmentId?: string): Promise<void> {
    try {
      if (!this.pageId) throw new Error("Page ID required to send messages")

      const endpoint = `${GRAPH_API_BASE}/${this.pageId}/messages`

      if (attachmentId) {
        const attachRes = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            recipient: { id: recipientId },
            message: { attachment: { type: "image", payload: { attachment_id: attachmentId } } },
            access_token: this.accessToken,
            appsecret_proof: this.appSecretProof,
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
            appsecret_proof: this.appSecretProof,
          }),
        })
        const textData = await textRes.json()
        if (textData.error) throw new Error(textData.error.message)
      }
    } catch (error) {
      console.error("Facebook sendMessage error:", error)
      throw error
    }
  }

  async disconnect(): Promise<void> {
    this.accessToken = ""
  }
}
