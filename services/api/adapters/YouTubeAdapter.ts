import { google } from "googleapis"
import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"
import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"
import type { FacebookPagePost } from "./FacebookAdapter"

const YOUTUBE_UPLOAD_BASE = "https://www.googleapis.com/upload/youtube/v3"

/**
 * Build an OAuth2 client that can work with either an access token or a
 * refresh token.  When client credentials are available in env we set them so
 * the googleapis library can auto-refresh if needed.
 */
function makeAuth(token: string) {
  const clientId = process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET
  const auth = clientId && clientSecret
    ? new google.auth.OAuth2(clientId, clientSecret)
    : new google.auth.OAuth2()
  // Tokens starting with "1//" are refresh tokens; others are bearer tokens.
  if (token.startsWith("1//")) {
    auth.setCredentials({ refresh_token: token })
  } else {
    auth.setCredentials({ access_token: token })
  }
  return auth
}

export class YouTubeAdapter implements ISocialPlatformAdapter {
  private accessToken: string
  private accountId: string

  constructor(accessToken: string, accountId = "") {
    this.accessToken = accessToken
    this.accountId = accountId
  }

  async fetchProfile(): Promise<Profile> {
    const auth = makeAuth(this.accessToken)
    const youtube = google.youtube({ version: "v3", auth })

    const res = await youtube.channels.list({
      part: ["snippet", "statistics"],
      mine: true,
    })

    const channel = res.data.items?.[0]
    if (!channel) throw new Error("No YouTube channel found for this account")

    const snippet = channel.snippet!
    const statistics = channel.statistics!

    return {
      id: channel.id!,
      platform: "youtube",
      username: snippet.customUrl ? `@${snippet.customUrl.replace(/^@/, "")}` : `@${channel.id}`,
      displayName: snippet.title!,
      avatarUrl: snippet.thumbnails?.default?.url ?? undefined,
      followersCount: parseInt(statistics.subscriberCount ?? "0", 10),
      isConnected: true,
      accessToken: this.accessToken,
    }
  }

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

    const videoMetadata = {
      snippet: {
        title: post.content.slice(0, 100) || "Untitled Video",
        description: post.content,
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
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json",
          "X-Upload-Content-Type": "video/*",
          "X-Upload-Content-Length": "0",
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

    const uploadUri = initiateResponse.headers.get("Location")
    if (!uploadUri) throw new Error("YouTube did not return an upload URI")

    const videoUrl = post.mediaUrls[0]
    const videoResponse = await fetch(videoUrl)
    if (!videoResponse.ok) throw new Error(`Failed to fetch video from URL: ${videoUrl}`)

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

  async getAnalytics(params: AnalyticsParams): Promise<AnalyticsData> {
    const auth = makeAuth(this.accessToken)
    const youtube = google.youtube({ version: "v3", auth })
    const youtubeAnalytics = google.youtubeAnalytics({ version: "v2", auth })

    const startDate = params.startDate.toISOString().split("T")[0]
    const endDate = params.endDate.toISOString().split("T")[0]

    let totalViews = 0
    let totalLikes = 0
    let totalComments = 0
    const trends: { date: string; value: number }[] = []

    try {
      const analyticsRes = await youtubeAnalytics.reports.query({
        ids: "channel==MINE",
        startDate,
        endDate,
        metrics: "views,likes,comments,estimatedMinutesWatched",
        dimensions: "day",
        sort: "day",
      })

      for (const row of analyticsRes.data.rows ?? []) {
        const [day, views, likes, comments] = row as [string, number, number, number, number]
        totalViews += views || 0
        totalLikes += likes || 0
        totalComments += comments || 0
        trends.push({ date: day, value: views || 0 })
      }
    } catch {
    }

    if (totalViews === 0) {
      const channelRes = await youtube.channels.list({
        part: ["statistics"],
        mine: true,
      })
      const stats = channelRes.data.items?.[0]?.statistics
      if (stats) {
        totalViews = parseInt(stats.viewCount ?? "0", 10)
        totalComments = parseInt(stats.commentCount ?? "0", 10)
      }
    }

    const engagement =
      totalViews > 0
        ? Math.round(((totalLikes + totalComments) / totalViews) * 100 * 10) / 10
        : 0

    return {
      platform: "youtube",
      period: { start: params.startDate, end: params.endDate },
      metrics: {
        likes: totalLikes,
        comments: totalComments,
        shares: 0,
        reach: totalViews,
        impressions: totalViews,
        engagement,
        views: totalViews,
      },
      trends,
    }
  }

  /**
   * Fetch up to 50 most recent channel videos with per-video stats.
   * Maps into the shared FacebookPagePost shape so the generic sync/fallback
   * logic can handle it without a separate interface.
   *   reactions  → YouTube likes
   *   comments   → YouTube comments
   *   shares     → 0 (not available via basic API)
   *   impressions → view count
   *   reach       → view count
   */
  async fetchPagePosts(): Promise<FacebookPagePost[]> {
    const auth = makeAuth(this.accessToken)
    const youtube = google.youtube({ version: "v3", auth })

    // 1. Get the uploads playlist ID for this channel
    const channelRes = await youtube.channels.list({
      part: ["contentDetails"],
      mine: true,
    })
    const uploadsPlaylistId =
      channelRes.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads
    if (!uploadsPlaylistId) return []

    // 2. Get the latest 50 video IDs from the uploads playlist
    const playlistRes = await youtube.playlistItems.list({
      part: ["snippet"],
      playlistId: uploadsPlaylistId,
      maxResults: 50,
    })
    const items = playlistRes.data.items ?? []
    if (items.length === 0) return []

    const videoIds = items
      .map((item) => item.snippet?.resourceId?.videoId)
      .filter((id): id is string => Boolean(id))

    // 3. Batch-fetch statistics + snippet for all videos in one API call
    const videosRes = await youtube.videos.list({
      part: ["statistics", "snippet"],
      id: videoIds,
    })

    const posts: FacebookPagePost[] = []
    for (const video of videosRes.data.items ?? []) {
      const stats = video.statistics ?? {}
      const snippet = video.snippet ?? {}
      posts.push({
        externalId: video.id!,
        message: snippet.title ?? "",
        createdTime: snippet.publishedAt ?? new Date().toISOString(),
        fullPicture:
          snippet.thumbnails?.maxres?.url ??
          snippet.thumbnails?.high?.url ??
          snippet.thumbnails?.default?.url ??
          undefined,
        reactions: parseInt(stats.likeCount ?? "0", 10),
        comments: parseInt(stats.commentCount ?? "0", 10),
        shares: 0,
        impressions: parseInt(stats.viewCount ?? "0", 10),
        reach: parseInt(stats.viewCount ?? "0", 10),
      })
    }

    // Return most-recent-first
    return posts.sort(
      (a, b) => new Date(b.createdTime).getTime() - new Date(a.createdTime).getTime()
    )
  }

  async fetchComments(postId?: string): Promise<Comment[]> {
    const auth = makeAuth(this.accessToken)
    const youtube = google.youtube({ version: "v3", auth })
    const comments: Comment[] = []

    try {
      if (postId) {
        // Fetch top-level comments for a specific video
        const res = await youtube.commentThreads.list({
          part: ["snippet"],
          videoId: postId,
          maxResults: 50,
          order: "time",
        })
        for (const thread of res.data.items ?? []) {
          const top = thread.snippet?.topLevelComment?.snippet
          if (!top) continue
          comments.push({
            id: thread.id ?? `yt_${Date.now()}`,
            accountId: this.accountId,
            platform: "youtube",
            postId,
            author: top.authorDisplayName ?? "Unknown",
            content: top.textDisplay ?? "",
            timestamp: top.publishedAt ? new Date(top.publishedAt) : new Date(),
            isRead: false,
          })
        }
      } else {
        // No specific video — get recent comments across the channel by fetching the
        // latest 5 uploads and pulling one page of comments from each.
        const channelRes = await youtube.channels.list({
          part: ["contentDetails"],
          mine: true,
        })
        const uploadsId =
          channelRes.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads
        if (uploadsId) {
          const playlistRes = await youtube.playlistItems.list({
            part: ["snippet"],
            playlistId: uploadsId,
            maxResults: 5,
          })
          const videoIds = (playlistRes.data.items ?? [])
            .map((i) => i.snippet?.resourceId?.videoId)
            .filter((id): id is string => Boolean(id))

          for (const vid of videoIds) {
            try {
              const threadRes = await youtube.commentThreads.list({
                part: ["snippet"],
                videoId: vid,
                maxResults: 20,
                order: "time",
              })
              for (const thread of threadRes.data.items ?? []) {
                const top = thread.snippet?.topLevelComment?.snippet
                if (!top) continue
                comments.push({
                  id: thread.id ?? `yt_${Date.now()}`,
                  accountId: this.accountId,
                  platform: "youtube",
                  postId: vid,
                  author: top.authorDisplayName ?? "Unknown",
                  content: top.textDisplay ?? "",
                  timestamp: top.publishedAt ? new Date(top.publishedAt) : new Date(),
                  isRead: false,
                })
              }
            } catch {
              // comments disabled on this video — skip
            }
          }
        }
      }
    } catch {
      // API unavailable or insufficient scope — return empty
    }

    // Sort newest first
    return comments.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
  }

  async fetchMessages(): Promise<Message[]> {
    return []
  }

  async replyToComment(_commentId: string, _content: string): Promise<void> {}

  async sendMessage(_recipientId: string, _content: string): Promise<void> {}

  async disconnect(): Promise<void> {}
}
