import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"
import type { FacebookPagePost } from "./facebookAdapter"

export interface ISocialPlatformAdapter {
  fetchProfile(): Promise<Profile>
  schedulePost(post: PostData): Promise<PostResponse>
  getAnalytics(params: AnalyticsParams): Promise<AnalyticsData>
  fetchPagePosts?(): Promise<FacebookPagePost[]>
  fetchComments(postId?: string): Promise<Comment[]>
  fetchMessages(): Promise<Message[]>
  replyToComment(commentId: string, content: string): Promise<void>
  sendMessage(recipientId: string, content: string, attachmentId?: string): Promise<void>
  disconnect(): Promise<void>
}
