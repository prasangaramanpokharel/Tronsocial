import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"
import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"

const GRAPH_API_VERSION = "v18.0"
const GRAPH_API_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`

/**
 * Facebook Platform Adapter
 * Implements ISocialPlatformAdapter for Facebook Graph API
 */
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
    try {
      const fields = "id,name,picture,followers_count"
      const endpoint = this.pageId 
        ? `${GRAPH_API_BASE}/${this.pageId}?fields=${fields}&access_token=${this.accessToken}`
        : `${GRAPH_API_BASE}/me?fields=${fields}&access_token=${this.accessToken}`

      const response = await fetch(endpoint)
      const data = await response.json()

      if (data.error) {
        throw new Error(data.error.message)
      }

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
      const endpoint = this.pageId
        ? `${GRAPH_API_BASE}/${this.pageId}/feed`
        : `${GRAPH_API_BASE}/me/feed`

      const body: any = {
        message: post.content,
        access_token: this.accessToken,
      }

      // Add scheduled publish time if provided
      if (post.scheduledAt) {
        body.published = false
        body.scheduled_publish_time = Math.floor(new Date(post.scheduledAt).getTime() / 1000)
      }

      // Add media if provided
      if (post.mediaUrls && post.mediaUrls.length > 0) {
        // For single image
        if (post.mediaUrls.length === 1) {
          body.url = post.mediaUrls[0]
        }
        // For multiple images, we need to use a different endpoint
        // This is simplified - actual implementation would upload images first
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      })

      const data = await response.json()

      if (data.error) {
        throw new Error(data.error.message)
      }

      return {
        id: post.id || data.id,
        platform: "facebook",
        accountId: this.accountId,
        status: post.scheduledAt ? "scheduled" : "published",
        externalId: data.id,
      }
    } catch (error) {
      console.error("Facebook schedulePost error:", error)
      throw error
    }
  }

  async getAnalytics(params: AnalyticsParams): Promise<AnalyticsData> {
    try {
      if (!this.pageId) {
        throw new Error("Page ID required for analytics")
      }

      // Fetch page insights
      const metrics = "page_impressions,page_engaged_users,page_post_engagements,page_fans"
      const endpoint = `${GRAPH_API_BASE}/${this.pageId}/insights?metric=${metrics}&access_token=${this.accessToken}`

      const response = await fetch(endpoint)
      const data = await response.json()

      if (data.error) {
        throw new Error(data.error.message)
      }

      // Parse insights data
      const insights = data.data || []
      const metricsData: any = {}

      insights.forEach((insight: any) => {
        const latestValue = insight.values?.[insight.values.length - 1]?.value || 0
        metricsData[insight.name] = latestValue
      })

      return {
        platform: "facebook",
        period: {
          start: params.startDate,
          end: params.endDate,
        },
        metrics: {
          likes: metricsData.page_fans || 0,
          comments: 0, // Would need separate API call
          shares: 0, // Would need separate API call
          reach: metricsData.page_engaged_users || 0,
          impressions: metricsData.page_impressions || 0,
          engagement: metricsData.page_post_engagements || 0,
        },
        trends: [], // Would need to process time-series data
      }
    } catch (error) {
      console.error("Facebook getAnalytics error:", error)
      throw error
    }
  }

  async fetchComments(postId?: string): Promise<Comment[]> {
    try {
      if (!postId) {
        throw new Error("Post ID required to fetch comments")
      }

      const endpoint = `${GRAPH_API_BASE}/${postId}/comments?fields=id,from,message,created_time&access_token=${this.accessToken}`
      const response = await fetch(endpoint)
      const data = await response.json()

      if (data.error) {
        throw new Error(data.error.message)
      }

      return (data.data || []).map((comment: any) => ({
        id: comment.id,
        platform: "facebook" as const,
        postId: postId,
        author: comment.from.name,
        authorAvatar: `https://graph.facebook.com/${comment.from.id}/picture`,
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
      if (!this.pageId) {
        throw new Error("Page ID required for messages")
      }

      const endpoint = `${GRAPH_API_BASE}/${this.pageId}/conversations?fields=messages{message,from,created_time}&access_token=${this.accessToken}`
      const response = await fetch(endpoint)
      const data = await response.json()

      if (data.error) {
        throw new Error(data.error.message)
      }

      const messages: Message[] = []
      
      ;(data.data || []).forEach((conversation: any) => {
        conversation.messages?.data?.forEach((msg: any) => {
          messages.push({
            id: msg.id,
            platform: "facebook" as const,
            sender: msg.from?.name || "Unknown",
            senderAvatar: msg.from?.id ? `https://graph.facebook.com/${msg.from.id}/picture` : undefined,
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
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: content,
          access_token: this.accessToken,
        }),
      })

      const data = await response.json()

      if (data.error) {
        throw new Error(data.error.message)
      }
    } catch (error) {
      console.error("Facebook replyToComment error:", error)
      throw error
    }
  }

  async sendMessage(recipientId: string, content: string): Promise<void> {
    try {
      if (!this.pageId) {
        throw new Error("Page ID required to send messages")
      }

      const endpoint = `${GRAPH_API_BASE}/${this.pageId}/messages`
      
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          recipient: { id: recipientId },
          message: { text: content },
          access_token: this.accessToken,
        }),
      })

      const data = await response.json()

      if (data.error) {
        throw new Error(data.error.message)
      }
    } catch (error) {
      console.error("Facebook sendMessage error:", error)
      throw error
    }
  }

  async disconnect(): Promise<void> {
    // Revoke access token (optional - tokens auto-expire)
    // In production, you might want to call the Graph API to revoke permissions
    this.accessToken = ""
  }
}
