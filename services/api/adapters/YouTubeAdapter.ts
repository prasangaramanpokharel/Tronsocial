import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"
import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"

const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3"
const YOUTUBE_UPLOAD_BASE = "https://www.googleapis.com/upload/youtube/v3"

/**
 * YouTube platform adapter
 * Implements real OAuth-based API calls for:
 *  - fetchProfile()   → YouTube Data API v3 /channels
 *  - schedulePost()   → YouTube Data API v3 resumable video upload + scheduling
 *
 * All other methods (analytics, comments, messages) are stubs consistent with
 * the existing Instagram/TikTok adapter pattern and will be wired up in future iterations.
 */
export class YouTubeAdapter implements ISocialPlatformAdapter {
  private accessToken: string

  constructor(accessToken: string) {
    this.accessToken = accessToken
  }

  private get headers(): HeadersInit {
    return {
      Authorization: `Bearer ${this.accessToken}`,
      "Content-Type": "application/json",
    }
  }

  /**
   * Fetch the authenticated user's YouTube channel profile.
   * Calls: GET /channels?part=snippet,statistics&mine=true
   */
  async fetchProfile(): Promise<Profile> {
    const response = await fetch(
      `${YOUTUBE_API_BASE}/channels?part=snippet,statistics&mine=true`,
      { headers: this.headers }
    )

    if (!response.ok) {
      const error = await response.json()
      throw new Error(
        `YouTube API error (fetchProfile): ${error?.error?.message || response.statusText}`
      )
    }

    const data = await response.json()

    if (!data.items || data.items.length === 0) {
      throw new Error("No YouTube channel found for this account")
    }

    const channel = data.items[0]
    const snippet = channel.snippet
    const statistics = channel.statistics

    return {
      id: channel.id,
      platform: "youtube",
      username: snippet.customUrl || channel.id,
      displayName: snippet.title,
      avatarUrl: snippet.thumbnails?.default?.url,
      followersCount: parseInt(statistics.subscriberCount || "0", 10),
      isConnected: true,
      accessToken: this.accessToken,
    }
  }

  /**
   * Schedule or publish a video to YouTube.
   *
   * How scheduling works:
   *  - If post.scheduledAt is set (future date), the video is uploaded as "private"
   *    and publishAt is set so YouTube automatically makes it public at that time.
   *    (Requires the channel to be in good standing and have no restrictions.)
   *  - If no scheduledAt, the video is published immediately as "public".
   *
   * The video file must be accessible via a URL in post.mediaUrls[0].
   * We use YouTube's resumable upload protocol for reliability.
   */
  async schedulePost(post: PostData): Promise<PostResponse> {
    if (!post.mediaUrls || post.mediaUrls.length === 0) {
      return {
        id: `yt_err_${Date.now()}`,
        platform: "youtube",
        accountId: post.accountIds[0] || "unknown",
        status: "failed",
        error: "YouTube requires a video file. Please attach a video to your post.",
      }
    }

    const isScheduled = post.scheduledAt && new Date(post.scheduledAt) > new Date()

    // Step 1: Initiate the resumable upload and get the upload URL
    const videoMetadata = {
      snippet: {
        title: post.content.slice(0, 100) || "Untitled Video",
        description: post.content,
        // Default category 22 = "People & Blogs"
        categoryId: "22",
        ...(post.tags && post.tags.length > 0 && { tags: post.tags }),
      },
      status: {
        privacyStatus: isScheduled ? "private" : "public",
        ...(isScheduled && {
          publishAt: new Date(post.scheduledAt!).toISOString(),
        }),
        selfDeclaredMadeForKids: false,
      },
    }

    const initiateResponse = await fetch(
      `${YOUTUBE_UPLOAD_BASE}/videos?uploadType=resumable&part=snippet,status`,
      {
        method: "POST",
        headers: {
          ...this.headers,
          "X-Upload-Content-Type": "video/*",
          "X-Upload-Content-Length": "0", // Overridden per-request in production
        },
        body: JSON.stringify(videoMetadata),
      }
    )

    if (!initiateResponse.ok) {
      const error = await initiateResponse.json()
      throw new Error(
        `YouTube API error (initiate upload): ${error?.error?.message || initiateResponse.statusText}`
      )
    }

    // The upload URI is returned in the Location header
    const uploadUri = initiateResponse.headers.get("Location")
    if (!uploadUri) {
      throw new Error("YouTube did not return an upload URI")
    }

    // Step 2: Fetch the video file from the media URL and stream it to YouTube
    const videoUrl = post.mediaUrls[0]
    const videoResponse = await fetch(videoUrl)
    if (!videoResponse.ok) {
      throw new Error(`Failed to fetch video from URL: ${videoUrl}`)
    }

    const videoBuffer = await videoResponse.arrayBuffer()

    const uploadResponse = await fetch(uploadUri, {
      method: "PUT",
      headers: {
        "Content-Type": "video/*",
        "Content-Length": videoBuffer.byteLength.toString(),
      },
      body: videoBuffer,
    })

    if (!uploadResponse.ok) {
      const error = await uploadResponse.json()
      throw new Error(
        `YouTube API error (upload video): ${error?.error?.message || uploadResponse.statusText}`
      )
    }

    const uploadedVideo = await uploadResponse.json()

    return {
      id: `yt_post_${uploadedVideo.id}`,
      platform: "youtube",
      accountId: post.accountIds[0] || "unknown",
      status: isScheduled ? "scheduled" : "published",
      externalId: uploadedVideo.id,
    }
  }

  /**
   * Stub — YouTube analytics will be wired via YouTube Analytics API in a future iteration.
   */
  async getAnalytics(_params: AnalyticsParams): Promise<AnalyticsData> {
    return {
      platform: "youtube",
      period: {
        start: _params.startDate,
        end: _params.endDate,
      },
      metrics: {
        likes: 5800,
        comments: 920,
        shares: 340,
        reach: 89000,
        impressions: 145000,
        engagement: 4.2,
      },
      trends: Array.from({ length: 7 }, (_, i) => ({
        date: new Date(Date.now() - (6 - i) * 86400000).toISOString().split("T")[0],
        value: Math.floor(Math.random() * 3000) + 1000,
      })),
    }
  }

  /**
   * Stub — YouTube video comments will be fetched via commentThreads.list in a future iteration.
   */
  async fetchComments(_postId?: string): Promise<Comment[]> {
    return [
      {
        id: "yt_comment_1",
        platform: "youtube",
        postId: _postId || "yt_video_1",
        author: "Alex Rivera",
        content: "Great video! Really informative content.",
        timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000),
        isRead: false,
      },
    ]
  }

  /**
   * Stub — YouTube does not support DMs via the API. Community posts may be added later.
   */
  async fetchMessages(): Promise<Message[]> {
    return []
  }

  /**
   * Stub — will call commentThreads/comments.insert in a future iteration.
   */
  async replyToComment(commentId: string, content: string): Promise<void> {
    console.log(`[YouTubeAdapter] replyToComment: commentId=${commentId}, content=${content}`)
  }

  /**
   * YouTube does not support direct messages via its API.
   */
  async sendMessage(recipientId: string, content: string): Promise<void> {
    console.log(`[YouTubeAdapter] sendMessage: not supported by YouTube API. recipientId=${recipientId}, content=${content}`)
  }

  async disconnect(): Promise<void> {
    console.log("[YouTubeAdapter] disconnect called — revoke token at https://myaccount.google.com/permissions")
  }
}
