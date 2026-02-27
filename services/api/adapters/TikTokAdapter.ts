import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"
import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"

const TIKTOK_API_BASE = "https://open.tiktokapis.com/v1"

export class TikTokAdapter implements ISocialPlatformAdapter {
  private accessToken: string
  private accountId: string

  constructor(accessToken: string, accountId?: string) {
    this.accessToken = accessToken
    this.accountId = accountId || `tt_${Date.now()}`
  }

  async fetchProfile(): Promise<Profile> {
    const response = await fetch(
      `${TIKTOK_API_BASE}/user/info/?fields=open_id,union_id,display_name,avatar_url,follower_count`,
      {
        headers: { Authorization: `Bearer ${this.accessToken}` },
      }
    )
    const data = await response.json()
    if (data.error) throw new Error(data.error_description || "Failed to fetch profile")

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

  async schedulePost(post: PostData): Promise<PostResponse> {
    const videoUrl = post.mediaUrls?.[0]

    if (!videoUrl) {
      throw new Error("TikTok requires a video to post")
    }

    const createRes = await fetch(`${TIKTOK_API_BASE}/post/publish/action/init/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        source_info: {
          source: "EXTERNAL_PLATFORM",
          platform: "VIBE_SOCIAL",
        },
        post_info: {
          title: post.content || "Posted from Vibe Social",
          video_url: videoUrl,
          disable_comment: false,
          disable_duet: false,
          disable_stitch: false,
        },
      }),
    })
    const createData = await createRes.json()
    if (createData.error) throw new Error(createData.error_description || "Failed to create post")

    return {
      id: post.id || createData.data?.publish_id,
      platform: "tiktok",
      accountId: this.accountId,
      status: "published",
      externalId: createData.data?.publish_id,
    }
  }

  async getAnalytics(params: AnalyticsParams): Promise<AnalyticsData> {
    try {
      // Try to get detailed analytics first
      const days = Math.ceil((new Date(params.endDate).getTime() - new Date(params.startDate).getTime()) / (1000 * 60 * 60 * 24))
      
      const metricsRes = await fetch(
        `${TIKTOK_API_BASE}/analytics/user/timeline/?metrics=follower_count,video_views,video_likes,video_downloads,video_shares,video_comments&days=${Math.min(days, 30)}`,
        {
          headers: { Authorization: `Bearer ${this.accessToken}` },
        }
      )
      const metricsData = await metricsRes.json()
      
      if (metricsData.error) {
        // Fallback: Get basic profile data if analytics API fails
        console.warn("TikTok analytics API failed:", metricsData.error_description)
        const profile = await this.fetchProfile()
        return {
          platform: "tiktok",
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
        }
      }

      const timeline = metricsData.data?.timeline || []
      const latestMetrics = timeline[timeline.length - 1] || {}

      return {
        platform: "tiktok",
        period: {
          start: params.startDate,
          end: params.endDate,
        },
        metrics: {
          likes: latestMetrics.video_likes || 0,
          comments: latestMetrics.video_comments || 0,
          shares: latestMetrics.video_shares || 0,
          reach: latestMetrics.video_views || 0,
          impressions: latestMetrics.video_views || 0,
          engagement: (latestMetrics.video_likes || 0) + (latestMetrics.video_comments || 0) + (latestMetrics.video_shares || 0),
        },
      }
    } catch (error) {
      console.warn("TikTok analytics fetch failed:", error)
      // Return empty analytics if API is unavailable
      return {
        platform: "tiktok",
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
      }
    }
  }

  async fetchComments(): Promise<Comment[]> {
    try {
      const videosRes = await fetch(
        `${TIKTOK_API_BASE}/user/videos/?fields=id,title,create_time`,
        {
          headers: { Authorization: `Bearer ${this.accessToken}` },
        }
      )
      const videosData = await videosRes.json()
      if (videosData.error) {
        console.warn("TikTok videos fetch failed:", videosData.error_description)
        return []
      }

      const videos = videosData.data?.videos || []
      const comments: Comment[] = []

      for (const video of videos.slice(0, 10)) {
        try {
          const commentsRes = await fetch(
            `${TIKTOK_API_BASE}/video/${video.id}/comments/?fields=id,text,create_time,user_id`,
            {
              headers: { Authorization: `Bearer ${this.accessToken}` },
            }
          )
          const commentsData = await commentsRes.json()
          if (commentsData.data?.comments) {
            for (const comment of commentsData.data.comments) {
              comments.push({
                id: comment.id,
                platform: "tiktok",
                postId: video.id,
                author: `user_${comment.user_id}`,
                content: comment.text,
                timestamp: new Date(comment.create_time * 1000),
                isRead: false,
              })
            }
          }
        } catch (error) {
          console.warn(`Failed to fetch comments for TikTok video ${video.id}:`, error)
          // Continue with other videos
        }
      }

      return comments
    } catch (error) {
      console.warn("TikTok fetchComments failed:", error)
      return []
    }
  }

  async fetchMessages(): Promise<Message[]> {
    try {
      const conversationsRes = await fetch(
        `${TIKTOK_API_BASE}/dm/conversations/?fields=conversation_id,last_message_create_time`,
        {
          headers: { Authorization: `Bearer ${this.accessToken}` },
        }
      )
      const conversationsData = await conversationsRes.json()
      if (conversationsData.error) {
        console.warn("TikTok conversations fetch failed:", conversationsData.error_description)
        return []
      }

      const conversations = conversationsData.data?.conversations || []
      const messages: Message[] = []

      for (const conversation of conversations.slice(0, 10)) {
        try {
          const messagesRes = await fetch(
            `${TIKTOK_API_BASE}/dm/conversations/${conversation.conversation_id}/messages/?fields=id,text,create_time,from_user_id`,
            {
              headers: { Authorization: `Bearer ${this.accessToken}` },
            }
          )
          const messagesData = await messagesRes.json()
          if (messagesData.data?.messages) {
            for (const message of messagesData.data.messages) {
              messages.push({
                id: message.id,
                platform: "tiktok",
                sender: `user_${message.from_user_id}`,
                content: message.text,
                timestamp: new Date(message.create_time * 1000),
                isRead: false,
              })
            }
          }
        } catch (error) {
          console.warn(`Failed to fetch messages for TikTok conversation ${conversation.conversation_id}:`, error)
          // Continue with other conversations
        }
      }

      return messages
    } catch (error) {
      console.warn("TikTok fetchMessages failed:", error)
      return []
    }
  }

  async replyToComment(commentId: string, content: string): Promise<void> {
    try {
      const replyRes = await fetch(
        `${TIKTOK_API_BASE}/comment/reply/`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            comment_id: commentId,
            content,
          }),
        }
      )
      const replyData = await replyRes.json()
      if (replyData.error) throw new Error(replyData.error_description || "Failed to reply to comment")
    } catch (error) {
      console.warn("TikTok replyToComment failed:", error)
      throw error
    }
  }

  async sendMessage(recipientId: string, content: string): Promise<void> {
    try {
      const messageRes = await fetch(
        `${TIKTOK_API_BASE}/dm/messages/create/`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            recipient_id: recipientId,
            content,
          }),
        }
      )
      const messageData = await messageRes.json()
      if (messageData.error) throw new Error(messageData.error_description || "Failed to send message")
    } catch (error) {
      console.warn("TikTok sendMessage failed:", error)
      throw error
    }
  }

  async disconnect(): Promise<void> {
    const revokeRes = await fetch(`${TIKTOK_API_BASE}/oauth/revoke/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ token: this.accessToken }),
    })
    const revokeData = await revokeRes.json()
    if (revokeData.error) throw new Error(revokeData.error_description || "Failed to disconnect account")
  }
}
