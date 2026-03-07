// Core types for social media platforms
export type Platform = "facebook" | "instagram" | "tiktok" | "youtube"

export type PostStatus = "draft" | "scheduled" | "published" | "failed"

export type ConnectionStatus = "connected" | "disconnected" | "testing" | "error"

export type MediaSource = "local" | "google-drive" | "dropbox"

export interface SocialAccount {
  id: string
  accountId: string // Unique identifier combining platform + external ID
  platform: Platform
  username: string
  displayName: string
  email?: string
  avatarUrl?: string
  followersCount: number
  connectionStatus: ConnectionStatus
  accessToken?: string
  refreshToken?: string
  tokenExpiresAt?: Date
  connectedAt: Date
  lastSyncedAt?: Date
}

export interface ConnectionCredentials {
  platform: Platform
  appId?: string
  appSecret?: string
  accessToken?: string
  clientId?: string
  clientKey?: string
  redirectUri?: string
}

export interface Profile {
  id: string
  platform: Platform
  username: string
  displayName: string
  avatarUrl?: string
  followersCount: number
  isConnected: boolean
  accessToken?: string
}

export interface PostData {
  id?: string
  platform: Platform
  accountIds: string[] // Support multiple accounts
  accountTokens?: Record<string, string>       // accountId -> accessToken
  accountRefreshTokens?: Record<string, string> // accountId -> refreshToken
  accountTokenExpiries?: Record<string, string> // accountId -> tokenExpiresAt ISO string
  content: string
  tags?: string[]           // YouTube video tags
  mediaUrls?: string[]
  mediaSource?: MediaSource
  scheduledAt?: Date
  status: PostStatus
  createdAt: Date
  updatedAt: Date
}

export interface PostResponse {
  id: string
  platform: Platform
  accountId: string
  status: PostStatus
  externalId?: string
  error?: string
  // Returned when the server refreshed an expired OAuth token so the client can persist it
  newAccessToken?: string
  newTokenExpiresAt?: string
}

export interface AnalyticsParams {
  platform: Platform
  accountId?: string
  startDate: Date
  endDate: Date
  metrics?: string[]
}

export interface AnalyticsData {
  platform: Platform
  period: {
    start: Date
    end: Date
  }
  metrics: {
    likes: number
    comments: number
    shares: number
    reach: number
    impressions: number
    engagement: number
    views?: number
  }
  trends?: {
    date: string
    value: number
  }[]
}

export interface Comment {
  id: string
  accountId: string
  platform: Platform
  postId: string
  author: string
  authorAvatar?: string
  content: string
  timestamp: Date
  isRead: boolean
}

export interface MessageReaction {
  emoji: string   // e.g. "❤️", "😂", "👍"
  count: number
}

export interface ThreadMessage {
  id: string
  fromId: string
  fromName: string
  fromAvatar?: string
  isPage: boolean
  content: string
  timestamp: Date
  imageUrl?: string
  videoUrl?: string
  audioUrl?: string
  sticker?: string
  reactions?: MessageReaction[]
}

export interface Message {
  id: string
  conversationId?: string
  accountId: string
  platform: Platform
  senderId?: string
  sender: string
  senderAvatar?: string
  content: string
  timestamp: Date
  isRead: boolean
  imageUrl?: string
  videoUrl?: string
  reactions?: MessageReaction[]
}

export interface MediaFile {
  id: string
  name: string
  url: string
  type: string
  size: number
  source: MediaSource
  uploadedAt: Date
}

export interface DriveConfig {
  provider: "google-drive" | "dropbox"
  accessToken: string
  refreshToken?: string
  folderId?: string
  folderPath?: string
}
