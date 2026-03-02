import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"
import type { FacebookPagePost } from "./FacebookAdapter"

/**
 * Unified interface for social media platform adapters
 * Implements the Adapter Pattern to abstract platform-specific API calls
 */
export interface ISocialPlatformAdapter {
  /**
   * Fetch user profile information
   */
  fetchProfile(): Promise<Profile>

  /**
   * Schedule or publish a post
   */
  schedulePost(post: PostData): Promise<PostResponse>

  /**
   * Get analytics data for a specific time period
   */
  getAnalytics(params: AnalyticsParams): Promise<AnalyticsData>

  /**
   * (Optional) Fetch all page/channel posts with per-post stats.
   * Only platforms that support this (e.g. Facebook) implement it.
   */
  fetchPagePosts?(): Promise<FacebookPagePost[]>

  /**
   * Fetch comments from posts
   */
  fetchComments(postId?: string): Promise<Comment[]>

  /**
   * Fetch direct messages
   */
  fetchMessages(): Promise<Message[]>

  /**
   * Reply to a comment
   */
  replyToComment(commentId: string, content: string): Promise<void>

  /**
   * Send a direct message
   */
  sendMessage(recipientId: string, content: string): Promise<void>

  /**
   * Disconnect the account
   */
  disconnect(): Promise<void>
}
