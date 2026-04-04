import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"
import type { FacebookPagePost } from "./facebookAdapter"

export interface ISocialPlatformAdapter {
  fetchProfile(): Promise<Profile>
  schedulePost(post: PostData): Promise<PostResponse>
  getAnalytics(params: AnalyticsParams): Promise<AnalyticsData>
  fetchPagePosts?(): Promise<FacebookPagePost[]>
  fetchPagePhotos?(limit?: number, since?: number, until?: number): Promise<Array<{ id: string; createdTime: string; link: string; picture: string; name?: string }>>
  fetchPageVideos?(limit?: number, since?: number, until?: number): Promise<Array<{ id: string; title?: string; description?: string; createdTime: string; length: number; views: number; permalinkUrl: string }>>
  fetchPageFeed?(limit?: number, since?: number, until?: number): Promise<Array<{ id: string; message: string; createdTime: string; permalinkUrl: string; reactions: number; comments: number; shares: number }>>
  fetchPageInsights?(days: number): Promise<{ reach: number; impressions: number; views: number; mediaViews: number; mediaViewsUnique: number; followers: number }>
  hideComment?(commentId: string, hide: boolean): Promise<void>
  fetchComments(postId?: string): Promise<Comment[]>
  fetchMessages(): Promise<Message[]>
  replyToComment(commentId: string, content: string): Promise<void>
  sendMessage(recipientId: string, content: string, attachmentId?: string): Promise<void>
  disconnect(): Promise<void>
}
