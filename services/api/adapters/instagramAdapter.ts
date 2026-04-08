import { ISocialPlatformAdapter } from "./socialPlatformAdapter"
import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"
import { readFile } from "fs/promises"
import { join } from "path"
import type { FacebookPagePost } from "./facebookAdapter"
import { buildAuthParams, getAppSecretProof } from "@/lib/oauth/authParams"
import { config } from "@/lib/config"

export class InstagramAdapter implements ISocialPlatformAdapter {
  private accessToken: string
  private igUserId: string
  private accountId: string
  private appSecret: string

  constructor(accessToken: string, accountId: string, igUserId?: string) {
    this.accessToken = accessToken
    this.accountId = accountId
    this.appSecret = config.instagram.appSecret
    this.igUserId = igUserId || (
      accountId.startsWith("instagram_")
        ? accountId.replace("instagram_", "")
        : accountId
    )
  }

  private authParams(): string {
    return buildAuthParams(this.accessToken, this.appSecret)
  }

  private authParamsNoProof(): string {
    return `access_token=${this.accessToken}`
  }

  async fetchProfile(): Promise<Profile> {
    const res = await fetch(
      `${config.graphApi.baseUrl}/${this.igUserId}` +
      `?fields=id,name,username,profile_picture_url,followers_count,biography,website,media_count,ig_id` +
      `&${this.authParams()}`
    )
    const data = await res.json()
    if (data.error) throw new Error(`Instagram API error (fetchProfile): ${data.error.message}`)

    return {
      id: data.id,
      platform: "instagram",
      username: `@${data.username || data.name}`,
      displayName: data.name,
      avatarUrl: data.profile_picture_url || undefined,
      followersCount: data.followers_count || 0,
      mediaCount: data.media_count,
      website: data.website,
      isConnected: true,
      accessToken: this.accessToken,
    }
  }

  private toPublicUrl(url: string): string {
    if (/^https?:\/\//i.test(url)) return url
    const base = (config.app.url || "").replace(/\/$/, "")
    return `${base}${url.startsWith("/") ? "" : "/"}${url}`
  }

  async schedulePost(post: PostData): Promise<PostResponse> {
    if (!this.igUserId) {
      throw new Error("No Instagram User ID found. Please reconnect your Instagram account.")
    }

    const mediaUrls = post.mediaUrls ?? []
    const firstMedia = mediaUrls[0]
    const isVideo = firstMedia && /\.(mp4|mov|avi|mkv|webm)$/i.test(firstMedia)
    const imageUrls = mediaUrls.filter((u) => /\.(jpg|jpeg|png|gif|webp)$/i.test(u))
    const isImage = !isVideo && imageUrls.length > 0
    const isCarousel = imageUrls.length > 1
    const isScheduled = post.scheduledAt && new Date(post.scheduledAt) > new Date()
    const scheduledUnix = isScheduled
      ? Math.floor(new Date(post.scheduledAt!).getTime() / 1000)
      : undefined

    const proof = getAppSecretProof(this.accessToken, this.appSecret)

    let creationId: string

    if (isCarousel) {
      const childIds: string[] = await Promise.all(
        imageUrls.map(async (imgUrl) => {
          const publicUrl = this.toPublicUrl(imgUrl)
          const params: Record<string, string> = {
            image_url: publicUrl,
            is_carousel_item: "true",
            access_token: this.accessToken,
            ...(proof ? { appsecret_proof: proof } : {}),
          }
          const res = await fetch(`${config.graphApi.baseUrl}/${this.igUserId}/media`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(params),
          })
          const resData = await res.json()
          if (resData.error) {
            throw new Error(`Instagram API error (carousel item): ${resData.error.message}`)
          }
          return resData.id as string
        })
      )

      const carouselBody: Record<string, string> = {
        media_type: "CAROUSEL",
        children: childIds.join(","),
        caption: post.content,
        access_token: this.accessToken,
        ...(proof ? { appsecret_proof: proof } : {}),
        ...(isScheduled
          ? { published: "false", scheduled_publish_time: String(scheduledUnix) }
          : {}),
      }

      const containerRes = await fetch(`${config.graphApi.baseUrl}/${this.igUserId}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(carouselBody),
      })
      const containerData = await containerRes.json()
      if (containerData.error) {
        throw new Error(`Instagram API error (carousel container): ${containerData.error.message}`)
      }
      creationId = containerData.id

    } else if (isImage) {
      const publicUrl = this.toPublicUrl(imageUrls[0])
      const imageParams: Record<string, string> = {
        image_url: publicUrl,
        caption: post.content,
        access_token: this.accessToken,
        ...(proof ? { appsecret_proof: proof } : {}),
        ...(isScheduled
          ? { published: "false", scheduled_publish_time: String(scheduledUnix) }
          : {}),
      }
      const containerRes = await fetch(`${config.graphApi.baseUrl}/${this.igUserId}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(imageParams),
      })
      const containerData = await containerRes.json()
      if (containerData.error) {
        throw new Error(`Instagram API error (create container): ${containerData.error.message}`)
      }
      creationId = containerData.id

    } else if (isVideo) {
      const publicVideoUrl = this.toPublicUrl(firstMedia)
      if (/localhost|127\.0\.0\.1/.test(publicVideoUrl)) {
        throw new Error(
          "Instagram video upload requires a publicly accessible URL. " +
          "Set NEXT_PUBLIC_APP_URL to your production or tunnel URL in .env."
        )
      }

      const containerParams: Record<string, string> = {
        caption: post.content,
        media_type: "REELS",
        video_url: publicVideoUrl,
        share_to_feed: "true",
        access_token: this.accessToken,
        ...(proof ? { appsecret_proof: proof } : {}),
        ...(isScheduled
          ? { published: "false", scheduled_publish_time: String(scheduledUnix) }
          : {}),
      }

      const containerRes = await fetch(`${config.graphApi.baseUrl}/${this.igUserId}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(containerParams),
      })
      const containerData = await containerRes.json()
      if (containerData.error) {
        throw new Error(`Instagram API error (create container): ${containerData.error.message}`)
      }
      creationId = containerData.id
      await this.waitForContainerReady(creationId)

    } else {
      const containerParams: Record<string, string> = {
        caption: post.content,
        access_token: this.accessToken,
        ...(proof ? { appsecret_proof: proof } : {}),
        ...(isScheduled
          ? { published: "false", scheduled_publish_time: String(scheduledUnix) }
          : {}),
      }

      const containerRes = await fetch(`${config.graphApi.baseUrl}/${this.igUserId}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(containerParams),
      })
      const containerData = await containerRes.json()
      if (containerData.error) {
        throw new Error(`Instagram API error (create container): ${containerData.error.message}`)
      }
      creationId = containerData.id
    }

    if (isScheduled) {
      return {
        id: `ig_scheduled_${creationId}`,
        platform: "instagram",
        accountId: this.accountId,
        status: "scheduled",
        externalId: creationId,
      }
    }

    const publishRes = await fetch(`${config.graphApi.baseUrl}/${this.igUserId}/media_publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        creation_id: creationId,
        access_token: this.accessToken,
        ...(proof ? { appsecret_proof: proof } : {}),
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

  private async waitForContainerReady(
    creationId: string,
    maxWaitMs = 120_000,
    intervalMs = 5_000
  ): Promise<void> {
    const deadline = Date.now() + maxWaitMs
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, intervalMs))
      const res = await fetch(
        `${config.graphApi.baseUrl}/${creationId}?fields=status_code&${this.authParams()}`
      )
      const data = await res.json()
      if (data.error) throw new Error(`Instagram container status error: ${data.error.message}`)
      if (data.status_code === "FINISHED") return
      if (data.status_code === "ERROR") throw new Error("Instagram video container processing failed.")
    }
    throw new Error("Instagram video container processing timed out after 2 minutes.")
  }

  async getAnalytics(params: AnalyticsParams): Promise<AnalyticsData> {
    const since = Math.floor(params.startDate.getTime() / 1000)
    const until = Math.floor(params.endDate.getTime() / 1000)

    const insightsRes = await fetch(
      `${config.graphApi.baseUrl}/${this.igUserId}/insights` +
      `?metric=impressions,reach,profile_views,follower_count&period=day&since=${since}&until=${until}` +
      `&${this.authParams()}`
    )
    const insightsData = await insightsRes.json()
    if (insightsData.error) {
      throw new Error(`Instagram API error (analytics/insights): ${insightsData.error.message}`)
    }

    const metricsMap: Record<string, number> = {}
    for (const insight of insightsData.data || []) {
      const latest = insight.values?.[insight.values.length - 1]?.value ?? 0
      metricsMap[insight.name] = typeof latest === "number" ? latest : 0
    }

    const impressionsSeries =
      insightsData.data?.find((d: { name: string }) => d.name === "impressions")?.values || []
    const trends = impressionsSeries.slice(-7).map((v: { end_time?: string; value?: number }) => ({
      date: v.end_time?.split("T")[0] || "",
      value: v.value || 0,
    }))

    let totalLikes = 0
    let totalComments = 0

    try {
      const mediaRes = await fetch(
        `${config.graphApi.baseUrl}/${this.igUserId}/media` +
        `?fields=id,like_count,comments_count,timestamp&limit=100` +
        `&${this.authParams()}`
      )
      const mediaData = await mediaRes.json()
      if (!mediaData.error) {
        for (const post of mediaData.data || []) {
          const postTime = post.timestamp ? new Date(post.timestamp).getTime() / 1000 : 0
          if (postTime >= since && postTime <= until) {
            totalLikes += post.like_count || 0
            totalComments += post.comments_count || 0
          }
        }
      }
    } catch { }

    const reach = metricsMap.reach || 0
    const impressions = metricsMap.impressions || 0
    const engagement =
      reach > 0 ? Math.round(((totalLikes + totalComments) / reach) * 100 * 10) / 10 : 0

    return {
      platform: "instagram",
      period: { start: params.startDate, end: params.endDate },
      metrics: {
        likes: totalLikes,
        comments: totalComments,
        shares: 0,
        reach,
        impressions,
        engagement,
      },
      trends,
    }
  }

  async fetchPagePosts(): Promise<FacebookPagePost[]> {
    if (!this.igUserId) return []

    const fields = [
      "id",
      "caption",
      "timestamp",
      "media_type",
      "media_url",
      "thumbnail_url",
      "like_count",
      "comments_count",
    ].join(",")

    const allPosts: FacebookPagePost[] = []
    let url: string | null =
      `${config.graphApi.baseUrl}/${this.igUserId}/media?fields=${fields}&limit=50&${this.authParams()}`

    type RawIgMedia = {
      id: string
      caption?: string
      timestamp: string
      thumbnail_url?: string
      media_url?: string
      like_count?: number
      comments_count?: number
    }
    while (url) {
      const res: Response = await fetch(url)
      const data: { data?: RawIgMedia[]; error?: unknown; paging?: { next?: string } } = await res.json()
      if (data.error) {
        break
      }

      const mediaBatch: FacebookPagePost[] = (data.data ?? []).map((item) => ({
        externalId: item.id,
        message: item.caption || "",
        createdTime: item.timestamp,
        fullPicture: item.thumbnail_url || item.media_url || undefined,
        reactions: item.like_count ?? 0,
        comments: item.comments_count ?? 0,
        shares: 0,
        impressions: 0,
        reach: 0,
        views: 0,
      }))

      await Promise.all(
        mediaBatch.map(async (post) => {
          try {
            const iRes: Response = await fetch(
              `${config.graphApi.baseUrl}/${post.externalId}/insights` +
              `?metric=impressions,reach,saved&${this.authParams()}`
            )
            const iData: { data?: { name: string; values?: { value: number }[] }[]; error?: unknown } = await iRes.json()
            if (!iData.error) {
              for (const insight of (iData.data ?? [])) {
                const val = insight.values?.[0]?.value ?? 0
                if (insight.name === "impressions") post.impressions = Number(val)
                if (insight.name === "reach") post.reach = Number(val)
                if (insight.name === "saved") post.shares = Number(val)
              }
            }
          } catch { }
        })
      )

      allPosts.push(...mediaBatch)
      url = data.paging?.next ?? null
    }

     return allPosts.sort(
       (a, b) => new Date(b.createdTime).getTime() - new Date(a.createdTime).getTime()
     )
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
     const metrics = ["reach", "saved", "likes", "comments", "shares", "video_views", "total_interactions"].join(",")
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
           case "video_views":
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

  private async fetchRecentMediaIds(): Promise<string[]> {
    const res = await fetch(
      `${config.graphApi.baseUrl}/${this.igUserId}/media?fields=id&limit=25&${this.authParams()}`
    )
    const data = await res.json()
    if (data.error) return []
    return (data.data ?? []).map((item: { id: string }) => item.id)
  }

  async fetchAllComments(extraPostIds: string[] = []): Promise<Comment[]> {
    const recentIds = await this.fetchRecentMediaIds().catch(() => [] as string[])
    const allIds = Array.from(new Set([...recentIds, ...extraPostIds]))

    const results = await Promise.all(
      allIds.map((postId) =>
        this.fetchComments(postId).catch(() => [] as Comment[])
      )
    )

    return results.flat().sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
  }

  async fetchComments(postId?: string): Promise<Comment[]> {
    if (!postId) return []

    const res = await fetch(
      `${config.graphApi.baseUrl}/${postId}/comments` +
      `?fields=id,username,text,timestamp,like_count,replies{id,username,text,timestamp,like_count}` +
      `&${this.authParams()}`
    )
    const data = await res.json()
    if (data.error) throw new Error(`Instagram API error (fetchComments): ${data.error.message}`)

    const comments: Comment[] = []
    for (const c of data.data || []) {
      comments.push({
        id: c.id,
        accountId: this.accountId,
        platform: "instagram",
        postId,
        author: c.username || "Unknown",
        authorAvatar: undefined,
        content: c.text,
        timestamp: new Date(c.timestamp),
        isRead: false,
        likeCount: c.like_count,
      })
    }

    return comments
  }

  private isCapabilityError(error: { code?: number; error_subcode?: number }): boolean {
    return (
      error.code === 3 ||
      error.code === 10 ||
      error.code === 200 ||
      error.error_subcode === 2069005 ||
      error.error_subcode === 2069006
    )
  }

  async fetchMessages(): Promise<Message[]> {
    const res = await fetch(
      `${config.graphApi.baseUrl}/${this.igUserId}/conversations` +
      `?platform=instagram` +
      `&fields=id,participants,messages{id,message,from,created_time,attachments},updated_time` +
      `&limit=20` +
      `&${this.authParamsNoProof()}`
    )
    const data = await res.json()
    if (data.error) {
      if (this.isCapabilityError(data.error)) {
        throw new Error("INSTAGRAM_MESSAGING_NOT_CONFIGURED")
      }
      throw new Error(`Instagram API error (fetchMessages): ${data.error.message}`)
    }

    const messages: Message[] = []

    for (const conversation of (data.data ?? [])) {
      const participants: { id: string; name: string; username?: string }[] =
        conversation.participants?.data ?? []
      const customer = participants.find((p) => p.id !== this.igUserId)
      if (!customer) continue

      const allMsgs: {
        id: string
        from?: { id: string; name: string; username?: string }
        message: string
        created_time: string
        attachments?: { data: { image_data?: { url: string }; mime_type?: string; file_url?: string }[] }
      }[] = conversation.messages?.data ?? []

      const latestCustomerMsg = allMsgs.find((m) => m.from?.id !== this.igUserId)
      if (!latestCustomerMsg) continue

      const attachment = latestCustomerMsg.attachments?.data?.[0]
      const imageUrl = attachment?.image_data?.url || attachment?.file_url || undefined
      const senderName = customer.username ? `@${customer.username}` : (customer.name || customer.id)

      messages.push({
        id: latestCustomerMsg.id,
        conversationId: conversation.id,
        accountId: this.accountId,
        platform: "instagram" as const,
        senderId: customer.id,
        sender: senderName,
        senderAvatar: undefined,
        content: latestCustomerMsg.message || (imageUrl ? "[Image]" : ""),
        timestamp: new Date(latestCustomerMsg.created_time),
        isRead: false,
        imageUrl,
      })
    }

    return messages
  }

  async fetchConversationThread(conversationId: string): Promise<import("@/types/social").ThreadMessage[]> {
    const res = await fetch(
      `${config.graphApi.baseUrl}/${conversationId}/messages` +
      `?fields=id,message,from,created_time,attachments` +
      `&limit=100&${this.authParamsNoProof()}`
    )
    const data: {
      data?: {
        id: string
        from?: { id: string; name: string; username?: string }
        message: string
        created_time: string
        attachments?: { data: { image_data?: { url: string }; file_url?: string }[] }
      }[]
      error?: { message?: string; code?: number; error_subcode?: number }
    } = await res.json()
    if (data.error) {
      if (this.isCapabilityError(data.error)) throw new Error("INSTAGRAM_MESSAGING_NOT_CONFIGURED")
      throw new Error(data.error.message || "Failed to fetch Instagram thread")
    }

    const rawMsgs = (data.data ?? []).slice().reverse()

    return rawMsgs.map((m) => {
      const isPage = m.from?.id === this.igUserId
      const attachment = m.attachments?.data?.[0]
      const imageUrl = attachment?.image_data?.url || attachment?.file_url || undefined
      const name = m.from?.username ? `@${m.from.username}` : (m.from?.name ?? (isPage ? "You" : "Unknown"))
      return {
        id: m.id,
        fromId: m.from?.id ?? "",
        fromName: name,
        fromAvatar: undefined,
        isPage,
        content: m.message || (imageUrl ? "" : ""),
        timestamp: new Date(m.created_time),
        imageUrl,
      }
    })
  }

  async replyToComment(commentId: string, content: string): Promise<void> {
    const proof = getAppSecretProof(this.accessToken, this.appSecret)
    const res = await fetch(`${config.graphApi.baseUrl}/${commentId}/replies`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: content,
        access_token: this.accessToken,
        ...(proof ? { appsecret_proof: proof } : {}),
      }),
    })
    const data = await res.json()
    if (data.error) throw new Error(`Instagram API error (replyToComment): ${data.error.message}`)
  }

  async sendMessage(recipientId: string, content: string): Promise<void> {
    const proof = getAppSecretProof(this.accessToken, this.appSecret)
    const body: Record<string, unknown> = {
      recipient: { id: recipientId },
      message: { text: content },
      access_token: this.accessToken,
      ...(proof ? { appsecret_proof: proof } : {}),
    }
    const res = await fetch(`${config.graphApi.baseUrl}/${this.igUserId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    const data = await res.json()
    if (data.error) {
      if (this.isCapabilityError(data.error)) throw new Error("INSTAGRAM_MESSAGING_NOT_CONFIGURED")
      throw new Error(`Instagram API error (sendMessage): ${data.error.message}`)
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
    try {
      let url = `${config.graphApi.baseUrl}/${this.igUserId}/media?fields=id,media_type,timestamp&limit=${limit}&${this.authParams()}`
      if (since) url += `&since=${since}`
      if (until) url += `&until=${until}`

      const res = await fetch(url)
      const data: { data?: Array<{ id: string; media_type: string; timestamp: string }> } = await res.json()

      const photos = (data.data || []).filter((m) => m.media_type === "IMAGE")

      return photos.map((p) => ({
        id: p.id,
        createdTime: p.timestamp,
        link: `https://instagram.com/p/${p.id}`,
        picture: "",
        name: "Instagram Photo",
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
    try {
      let url = `${config.graphApi.baseUrl}/${this.igUserId}/media?fields=id,media_type,timestamp,video_duration,play_count,caption&limit=${limit}&${this.authParams()}`
      if (since) url += `&since=${since}`
      if (until) url += `&until=${until}`

      const res = await fetch(url)
      const data: { data?: Array<{ id: string; media_type: string; timestamp: string; video_duration?: number; play_count?: number; caption?: string }> } = await res.json()

      const videos = (data.data || []).filter((m) => m.media_type === "VIDEO" || m.media_type === "CAROUSEL")

      return videos.map((v) => ({
        id: v.id,
        title: "Instagram Video",
        description: v.caption || undefined,
        createdTime: v.timestamp,
        length: v.video_duration || 0,
        views: v.play_count || 0,
        permalinkUrl: `https://instagram.com/p/${v.id}`,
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
    try {
      let url = `${config.graphApi.baseUrl}/${this.igUserId}/media?fields=id,caption,timestamp,like_count,comments_count&limit=${limit}&${this.authParams()}`
      if (since) url += `&since=${since}`
      if (until) url += `&until=${until}`

      const res = await fetch(url)
      const data: { data?: Array<{ id: string; caption?: string; timestamp: string; like_count?: number; comments_count?: number }> } = await res.json()

      return (data.data || []).map((m) => ({
        id: m.id,
        message: m.caption || "",
        createdTime: m.timestamp,
        permalinkUrl: `https://instagram.com/p/${m.id}`,
        reactions: m.like_count || 0,
        comments: m.comments_count || 0,
        shares: 0,
      }))
    } catch {
      return []
    }
  }
}
