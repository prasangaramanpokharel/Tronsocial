export type Platform = "facebook" | "instagram" | "tiktok" | "youtube"

export type PostStatus = "draft" | "scheduled" | "published" | "failed" | "processing"

export type ConnectionStatus = "connected" | "disconnected" | "testing" | "error"

export type MediaSource = "local" | "google-drive" | "dropbox"

export interface SocialAccount {
  id: string
  accountId: string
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
  website?: string
  category?: string
  verificationStatus?: string
  mediaCount?: number
  fanCount?: number
  phone?: string
  locationStreet?: string
  locationCity?: string
  locationZip?: string
  locationCountry?: string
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
  website?: string
  category?: string
  verificationStatus?: string
  mediaCount?: number
  fanCount?: number
  phone?: string
  locationStreet?: string
  locationCity?: string
  locationZip?: string
  locationCountry?: string
}

export interface PostData {
  id?: string
  platform: Platform
  accountIds: string[]
  content: string
  tags?: string[]
  mediaUrls?: string[]
  mediaSource?: MediaSource
  scheduledAt?: Date | string
  status: PostStatus
  createdAt: Date
  updatedAt: Date
  // Instagram-specific fields
  instagramLocation?: {
    id: string
    name: string
    city?: string
    country?: string
  }
  instagramProducts?: {
    id: string
    name: string
    price?: string
    url?: string
  }[]
  instagramMentions?: {
    username: string
    userId?: string
  }[]
  instagramAltText?: string
  instagramStoryOptions?: {
    hideFromProfile?: boolean
    closeToFriends?: boolean
    allowReplies?: boolean
    allowSharing?: boolean
  }
  instagramReelsOptions?: {
    shareToFeed?: boolean
    allowComments?: boolean
    allowLikes?: boolean
    allowSharing?: boolean
    allowRemix?: boolean
  }
}

export interface PostResponse {
  id: string
  platform: Platform
  accountId: string
  status: PostStatus
  externalId?: string
  error?: string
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
  postContent?: string
  postDbId?: string | null
  likeCount?: number
  isHidden?: boolean
  replies?: Comment[]
}

export interface MessageReaction {
  emoji: string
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

export interface PostStats {
  likes: number
  comments: number
  shares: number
  reach: number
  impressions: number
}

export interface PostRecord {
  id: string
  platform: Platform
  accountIds: string[]
  content: string
  tags: string[]
  mediaUrls: string[]
  mediaSource: string
  scheduledAt: string | null
  status: PostStatus
  externalId: string | null
  errorMessage: string | null
  publishedAt: string | null
  createdAt: string
  updatedAt: string
  stats?: PostStats
}
