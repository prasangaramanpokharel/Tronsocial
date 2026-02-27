import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"
import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"

export class WhatsAppAdapter implements ISocialPlatformAdapter {
  private accessToken: string
  private accountId: string

  constructor(accessToken: string, accountId?: string) {
    this.accessToken = accessToken
    this.accountId = accountId || `wa_${Date.now()}`
  }

  async fetchProfile(): Promise<Profile> {
    return {
      id: this.accountId,
      platform: "whatsapp",
      username: "whatsapp_business",
      displayName: "WhatsApp Business",
      followersCount: 0,
      isConnected: true,
      accessToken: this.accessToken,
    }
  }

  async schedulePost(post: PostData): Promise<PostResponse> {
    return {
      id: post.id || `wa_post_${Date.now()}`,
      platform: "whatsapp",
      accountId: this.accountId,
      status: post.scheduledAt ? "scheduled" : "published",
      externalId: `wa_external_${Date.now()}`,
    }
  }

  async getAnalytics(params: AnalyticsParams): Promise<AnalyticsData> {
    return {
      platform: "whatsapp",
      period: {
        start: params.startDate,
        end: params.endDate,
      },
      metrics: {
        likes: 0,
        comments: 0,
        shares: 0,
        reach: 0,
        impressions: 0,
        engagement: 0,
      },
      trends: [],
    }
  }

  async fetchComments(): Promise<Comment[]> {
    return []
  }

  async fetchMessages(): Promise<Message[]> {
    return []
  }

  async replyToComment(_commentId: string, _content: string): Promise<void> {
    return
  }

  async sendMessage(_recipientId: string, _content: string): Promise<void> {
    return
  }

  async disconnect(): Promise<void> {
    this.accessToken = ""
  }
}
