import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"
import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"

const GRAPH_API_VERSION = "v18.0"
const GRAPH_API_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`

export class InstagramAdapter implements ISocialPlatformAdapter {
  private accessToken: string
  private igUserId: string
  private accountId: string

  constructor(accessToken: string, accountId: string, igUserId?: string) {
    this.accessToken = accessToken
    this.accountId = accountId
    this.igUserId = igUserId || accountId.replace("instagram_", "")
  }

  async fetchProfile(): Promise<Profile> {
    const response = await fetch(
      `${GRAPH_API_BASE}/${this.igUserId}?fields=id,name,username,profile_picture_url,followers_count&access_token=${this.accessToken}`
    )
    const data = await response.json()
    if (data.error) throw new Error(data.error.message)

    return {
      id: data.id,
      platform: "instagram",
      username: data.username ? `@${data.username}` : `@${data.id}`,
      displayName: data.name || data.username || data.id,
      avatarUrl: data.profile_picture_url || undefined,
      followersCount: data.followers_count || 0,
      isConnected: true,
      accessToken: this.accessToken,
    }
  }

  async schedulePost(post: PostData): Promise<PostResponse> {
    const imageUrl = post.mediaUrls?.[0]

    if (imageUrl) {
      const containerRes = await fetch(`${GRAPH_API_BASE}/${this.igUserId}/media`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image_url: imageUrl,
          caption: post.content,
          access_token: this.accessToken,
        }),
      })
      const containerData = await containerRes.json()
      if (containerData.error) throw new Error(containerData.error.message)

      const publishRes = await fetch(`${GRAPH_API_BASE}/${this.igUserId}/media_publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creation_id: containerData.id,
          access_token: this.accessToken,
        }),
      })
      const publishData = await publishRes.json()
      if (publishData.error) throw new Error(publishData.error.message)

      return {
        id: post.id || publishData.id,
        platform: "instagram",
        accountId: this.accountId,
        status: "published",
        externalId: publishData.id,
      }
    }

    const captionRes = await fetch(`${GRAPH_API_BASE}/${this.igUserId}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        media_type: "REELS",
        caption: post.content,
        access_token: this.accessToken,
      }),
    })
    const captionData = await captionRes.json()
    if (captionData.error) throw new Error(captionData.error.message)

    return {
      id: post.id || captionData.id,
      platform: "instagram",
      accountId: this.accountId,
      status: "published",
      externalId: captionData.id,
    }
  }

  async getAnalytics(params: AnalyticsParams): Promise<AnalyticsData> {
    const metrics = "impressions,reach,profile_views"
    const since = Math.floor(new Date(params.startDate).getTime() / 1000)
    const until = Math.floor(new Date(params.endDate).getTime() / 1000)

    const insightsRes = await fetch(
      `${GRAPH_API_BASE}/${this.igUserId}/insights?metric=${metrics}&period=day&since=${since}&until=${until}&access_token=${this.accessToken}`
    )
    const insightsData = await insightsRes.json()
    if (insightsData.error) throw new Error(insightsData.error.message)

    const metricsMap: Record<string, number[]> = {}
    for (const item of insightsData.data || []) {
      metricsMap[item.name] = (item.values || []).map((v: { value: number }) => v.value)
    }

    const sum = (arr: number[] = []) => arr.reduce((a, b) => a + b, 0)

    const mediaRes = await fetch(
      `${GRAPH_API_BASE}/${this.igUserId}/media?fields=like_count,comments_count&access_token=${this.accessToken}`
    )
    const mediaData = await mediaRes.json()
    const mediaPosts: Array<{ like_count?: number; comments_count?: number }> = mediaData.data || []
    const totalLikes = mediaPosts.reduce((a, p) => a + (p.like_count || 0), 0)
    const totalComments = mediaPosts.reduce((a, p) => a + (p.comments_count || 0), 0)

    const reach = sum(metricsMap["reach"])
    const impressions = sum(metricsMap["impressions"])

    const trendsValues = metricsMap["impressions"] || []
    const trends = trendsValues.map((value, i) => ({
      date: new Date(since * 1000 + i * 86400000).toISOString().split("T")[0],
      value,
    }))

    return {
      platform: "instagram",
      period: { start: params.startDate, end: params.endDate },
      metrics: {
        likes: totalLikes,
        comments: totalComments,
        shares: 0,
        reach,
        impressions,
        engagement: reach > 0 ? Math.round(((totalLikes + totalComments) / reach) * 100 * 10) / 10 : 0,
      },
      trends,
    }
  }

  async fetchComments(postId?: string): Promise<Comment[]> {
    if (!postId) {
      const mediaRes = await fetch(
        `${GRAPH_API_BASE}/${this.igUserId}/media?fields=id&limit=10&access_token=${this.accessToken}`
      )
      const mediaData = await mediaRes.json()
      if (mediaData.error) throw new Error(mediaData.error.message)

      const allComments: Comment[] = []
      for (const media of mediaData.data || []) {
        const comments = await this.fetchComments(media.id)
        allComments.push(...comments)
      }
      return allComments
    }

    const response = await fetch(
      `${GRAPH_API_BASE}/${postId}/comments?fields=id,username,text,timestamp&access_token=${this.accessToken}`
    )
    const data = await response.json()
    if (data.error) throw new Error(data.error.message)

    return (data.data || []).map((comment: { id: string; username: string; text: string; timestamp: string }) => ({
      id: comment.id,
      platform: "instagram" as const,
      postId,
      author: comment.username,
      authorAvatar: undefined,
      content: comment.text,
      timestamp: new Date(comment.timestamp),
      isRead: false,
    }))
  }

  async fetchMessages(): Promise<Message[]> {
    const response = await fetch(
      `${GRAPH_API_BASE}/${this.igUserId}/conversations?fields=messages{message,from,created_time}&access_token=${this.accessToken}`
    )
    const data = await response.json()
    if (data.error) throw new Error(data.error.message)

    const messages: Message[] = []
    for (const conversation of data.data || []) {
      for (const msg of conversation.messages?.data || []) {
        messages.push({
          id: msg.id,
          platform: "instagram" as const,
          sender: msg.from?.username || msg.from?.name || "Unknown",
          senderAvatar: undefined,
          content: msg.message,
          timestamp: new Date(msg.created_time),
          isRead: false,
        })
      }
    }
    return messages
  }

  async replyToComment(commentId: string, content: string): Promise<void> {
    const response = await fetch(`${GRAPH_API_BASE}/${commentId}/replies`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: content, access_token: this.accessToken }),
    })
    const data = await response.json()
    if (data.error) throw new Error(data.error.message)
  }

  async sendMessage(recipientId: string, content: string): Promise<void> {
    const response = await fetch(`${GRAPH_API_BASE}/${this.igUserId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipient: { id: recipientId },
        message: { text: content },
        access_token: this.accessToken,
      }),
    })
    const data = await response.json()
    if (data.error) throw new Error(data.error.message)
  }

  async disconnect(): Promise<void> {
    this.accessToken = ""
  }
}
