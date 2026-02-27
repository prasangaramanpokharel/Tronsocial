import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"
import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"

const GRAPH_API_VERSION = "v18.0"
const GRAPH_API_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`

export class FacebookAdapter implements ISocialPlatformAdapter {
  private accessToken: string
  private pageId?: string
  private accountId: string

  constructor(accessToken: string, accountId: string, pageId?: string) {
    this.accessToken = accessToken
    this.accountId = accountId
    this.pageId = pageId
  }

  async fetchProfile(): Promise<Profile> {
    const fields = "id,name,picture.type(large),followers_count"
    const endpoint = this.pageId
      ? `${GRAPH_API_BASE}/${this.pageId}?fields=${fields}&access_token=${this.accessToken}`
      : `${GRAPH_API_BASE}/me?fields=${fields}&access_token=${this.accessToken}`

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
    const endpoint = this.pageId
      ? `${GRAPH_API_BASE}/${this.pageId}/feed`
      : `${GRAPH_API_BASE}/me/feed`

    const body: Record<string, unknown> = {
      message: post.content,
      access_token: this.accessToken,
    }

    if (post.scheduledAt) {
      body.published = false
      body.scheduled_publish_time = Math.floor(new Date(post.scheduledAt).getTime() / 1000)
    }

    if (post.mediaUrls && post.mediaUrls.length === 1) {
      body.url = post.mediaUrls[0]
    }

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })

    const data = await response.json()
    if (data.error) throw new Error(data.error.message)

    return {
      id: post.id || data.id,
      platform: "facebook",
      accountId: this.accountId,
      status: post.scheduledAt ? "scheduled" : "published",
      externalId: data.id,
    }
  }

  async getAnalytics(params: AnalyticsParams): Promise<AnalyticsData> {
    if (!this.pageId) throw new Error("Page ID required for analytics")

    const metrics = "page_impressions,page_engaged_users,page_post_engagements,page_fans"
    const endpoint = `${GRAPH_API_BASE}/${this.pageId}/insights?metric=${metrics}&access_token=${this.accessToken}`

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
  }

  async fetchComments(postId?: string): Promise<Comment[]> {
    if (!postId) throw new Error("Post ID required to fetch comments")

    const endpoint = `${GRAPH_API_BASE}/${postId}/comments?fields=id,from,message,created_time&access_token=${this.accessToken}`
    const response = await fetch(endpoint)
    const data = await response.json()
    if (data.error) throw new Error(data.error.message)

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
  }

  async fetchMessages(): Promise<Message[]> {
    if (!this.pageId) throw new Error("Page ID required for messages")

    const endpoint = `${GRAPH_API_BASE}/${this.pageId}/conversations?fields=messages{message,from,created_time}&access_token=${this.accessToken}`
    const response = await fetch(endpoint)
    const data = await response.json()
    if (data.error) throw new Error(data.error.message)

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
  }

  async replyToComment(commentId: string, content: string): Promise<void> {
    const response = await fetch(`${GRAPH_API_BASE}/${commentId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: content, access_token: this.accessToken }),
    })
    const data = await response.json()
    if (data.error) throw new Error(data.error.message)
  }

  async sendMessage(recipientId: string, content: string): Promise<void> {
    if (!this.pageId) throw new Error("Page ID required to send messages")

    const response = await fetch(`${GRAPH_API_BASE}/${this.pageId}/messages`, {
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
