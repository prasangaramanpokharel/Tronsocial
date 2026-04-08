export interface PostItem {
  id: string
  content: string
  platform: string
  publishedAt: string
  mediaUrls: string[]
  likes: number
  comments: number
  shares: number
  reach: number
  impressions: number
  views: number
  saved: number
  totalInteractions: number
}

export interface AnalyticsMetrics {
  likes: number
  comments: number
  shares: number
  reach: number
  impressions: number
  followers: number
  views: number
  mediaViews: number
  mediaViewsUnique: number
  engagementRate: number
  likesChange: number
  commentsChange: number
  sharesChange: number
  followersChange: number
}

export interface PlatformStat {
  platform: string
  followers: number
  engagement: number
  reach: number
  views: number
}

export interface TopPost {
  id: string
  content: string
  platform: string
  publishedAt: string
  mediaUrls: string[]
  likes: number
  comments: number
  shares: number
  reach: number
  impressions: number
  saved?: number
  totalInteractions?: number
}

export interface TrendPoint {
  date: string
  facebook: number
  instagram: number
  tiktok: number
  youtube: number
  [key: string]: string | number
}

export interface AnalyticsPageData {
  metrics: AnalyticsMetrics
  platformStats: PlatformStat[]
  topPosts: TopPost[]
  allPosts: TopPost[]
  trends: TrendPoint[]
}

export type PostSortKey = "date" | "reactions" | "reach" | "impressions" | "comments"
export type ChartMetric = "engagement" | "impressions" | "reach"

export interface MetricCard {
  name: string
  value: number
  change: number
  icon: React.ComponentType<{ className?: string }>
  color: string
  bg: string
  isPercentage?: boolean
}

export interface BestTime {
  hour: number
  avgEngagement: number
}

export interface BestDay {
  day: string
  dow: number
  avgEngagement: number
}

export interface BestTimesData {
  bestTimes: BestTime[]
  bestDays: BestDay[]
}

export interface ContentTypeData {
  type: string
  count: number
  avgLikes: number
  avgComments: number
  avgShares: number
  avgEngagement: number
  avgReach?: number
  totalEngagement?: number
}
