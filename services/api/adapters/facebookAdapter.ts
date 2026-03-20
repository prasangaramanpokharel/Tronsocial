import { ISocialPlatformAdapter } from "./socialPlatformAdapter"
import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message, ThreadMessage } from "@/types/social"
import { createHmac } from "crypto"
import { fetchMediaBuffer, getFilenameFromUrl, isVideoUrl, getPublicMediaUrl } from "@/utils/media"
import { GRAPH_API_BASE } from "@/lib/constants"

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
    const proof = this.appSecret ? this.appSecretProof : ""
    return `access_token=${this.accessToken}${proof ? `&appsecret_proof=${proof}` : ""}${extra}`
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
          form.append("appsecret_proof", this.appSecretProof)
        }
        
        if (isScheduledFuture) {
          form.append("published", "false")
          form.append("scheduled_publish_time", this.validateAndGetScheduledTime(post.scheduledAt!).toString())
        }

        const res = await fetch(`${GRAPH_API_BASE}/${this.pageId}/videos`, {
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
              form.append("appsecret_proof", this.appSecretProof)
            }

            const res = await fetch(`${GRAPH_API_BASE}/${this.pageId}/photos`, {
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
          feedBody.appsecret_proof = this.appSecretProof
        }
        
        if (isScheduledFuture) {
          feedBody.published = false
          feedBody.scheduled_publish_time = this.validateAndGetScheduledTime(post.scheduledAt!)
        }

        const res = await fetch(`${GRAPH_API_BASE}/${this.pageId}/feed`, {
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
          form.append("appsecret_proof", this.appSecretProof)
        }
        
        if (isScheduledFuture) {
          form.append("published", "false")
          form.append("scheduled_publish_time", this.validateAndGetScheduledTime(post.scheduledAt!).toString())
        }

        const res = await fetch(`${GRAPH_API_BASE}/${this.pageId}/photos`, {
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
          body.appsecret_proof = this.appSecretProof
        }
        
        if (isScheduledFuture) {
          body.published = false
          body.scheduled_publish_time = this.validateAndGetScheduledTime(post.scheduledAt!)
        }

        const res = await fetch(`${GRAPH_API_BASE}/${this.pageId}/feed`, {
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
    }

    const posts = await this._fetchPagePostsRaw()
    const totalReactions   = posts.reduce((s, p) => s + p.reactions, 0)
    const totalComments    = posts.reduce((s, p) => s + p.comments, 0)
    const totalShares      = posts.reduce((s, p) => s + p.shares, 0)
    const totalImpressions = posts.reduce((s, p) => s + p.impressions, 0)
    const totalReach       = posts.reduce((s, p) => s + p.reach, 0)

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
        views:       0,
      },
      trends: [],
    }
  }

  private async _fetchPagePostsRaw(): Promise<FacebookPagePost[]> {
    if (!this.pageId) return []

    const feedFields = [
      "id", "message", "story", "created_time", "full_picture",
      "reactions.summary(true)", "comments.summary(true)", "shares",
    ].join(",")

    const allPosts: FacebookPagePost[] = []

    type RawFbPost = {
      id: string; message?: string; story?: string; created_time: string
      full_picture?: string
      reactions?: { summary?: { total_count?: number } }
      comments?: { summary?: { total_count?: number } }
      shares?: { count?: number }
    }

    let url: string | null =
      `${GRAPH_API_BASE}/${this.pageId}/feed?fields=${feedFields}&limit=100&${this.authParams()}`
    while (url) {
      const res = await fetch(url)
      const data: { data?: RawFbPost[]; error?: unknown; paging?: { next?: string } } = await res.json()
      if (data.error) break
      for (const post of (data.data ?? [])) {
        allPosts.push({
          externalId:  post.id,
          message:     post.message || post.story || "",
          createdTime: post.created_time,
          fullPicture: post.full_picture,
          reactions:   post.reactions?.summary?.total_count ?? 0,
          comments:    post.comments?.summary?.total_count ?? 0,
          shares:      post.shares?.count ?? 0,
          impressions: 0,
          reach:       0,
        })
      }
      url = data.paging?.next ?? null
    }

    try {
      type RawVideo = {
        id: string; description?: string; title?: string; created_time: string
        picture?: string
        likes?: { summary?: { total_count?: number } }
        comments?: { summary?: { total_count?: number } }
        shares?: { count?: number }
        video_insights?: { data?: { name: string; values?: { value: number }[] }[] }
      }
      const videoFields = [
        "id", "description", "title", "created_time", "picture",
        "likes.summary(true)", "comments.summary(true)", "shares",
        "video_insights.fields(name,values)",
      ].join(",")
      let videoUrl: string | null =
        `${GRAPH_API_BASE}/${this.pageId}/videos?fields=${videoFields}&limit=50&${this.authParams()}`
      while (videoUrl) {
        const res = await fetch(videoUrl)
        const data: { data?: RawVideo[]; error?: unknown; paging?: { next?: string } } = await res.json()
        if (data.error) break
        for (const v of (data.data ?? [])) {
          const alreadyIn = allPosts.some((p) => p.externalId === v.id)
          if (alreadyIn) continue
          let views = 0
          let reach = 0
          for (const insight of (v.video_insights?.data ?? [])) {
            const val = insight.values?.[0]?.value ?? 0
            if (insight.name === "post_video_views") views = Number(val)
            if (insight.name === "post_video_views_unique") reach = Number(val)
          }
          allPosts.push({
            externalId:  v.id,
            message:     v.description || v.title || "",
            createdTime: v.created_time,
            fullPicture: v.picture,
            reactions:   v.likes?.summary?.total_count ?? 0,
            comments:    v.comments?.summary?.total_count ?? 0,
            shares:      v.shares?.count ?? 0,
            impressions: views,
            reach:       reach,
          })
        }
        videoUrl = data.paging?.next ?? null
      }
    } catch {}

    if (allPosts.length > 0) {
      await Promise.all(
        allPosts.map(async (post) => {
          if (post.impressions > 0 || post.reach > 0) return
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
          } catch {}
        })
      )
    }

    return allPosts
  }

  async fetchPagePosts(): Promise<FacebookPagePost[]> {
    return this._fetchPagePostsRaw()
  }

  async fetchComments(postId?: string): Promise<Comment[]> {
    if (!postId) throw new Error("Post ID required to fetch comments")

    const endpoint = `${GRAPH_API_BASE}/${postId}/comments?fields=id,from,message,created_time&${this.authParams()}`
    const response = await fetch(endpoint)
    const data = await response.json()

    const comments = (data.data || []) as { id: string; from: { id: string; name: string }; message: string; created_time: string }[]
    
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
    }))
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
      `${GRAPH_API_BASE}/${conversationId}/messages` +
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
  }

  async sendMessage(recipientId: string, content: string, attachmentId?: string): Promise<void> {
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
  }

  async disconnect(): Promise<void> {
    this.accessToken = ""
  }
}
