import useSWR from "swr"
import type { SWRConfiguration } from "swr"

const fetcher = (url: string) =>
  fetch(url, { credentials: "include" }).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.json()
  })

interface AnalyticsMetrics {
  likes: number; comments: number; shares: number
  reach: number; impressions: number; followers: number; views: number
  mediaViews: number; mediaViewsUnique: number
  engagementRate: number
  likesChange: number; commentsChange: number; sharesChange: number; followersChange: number
}

interface PlatformStat {
  platform: string; followers: number; engagement: number; reach: number; views: number
}

interface TopPost {
  id: string; content: string; platform: string; publishedAt: string
  mediaUrls: string[]; likes: number; comments: number; shares: number
  reach: number; impressions: number
}

interface TrendPoint {
  date: string; facebook: number; instagram: number; tiktok: number; youtube: number
  [key: string]: string | number
}

export interface AnalyticsData {
  metrics: AnalyticsMetrics
  platformStats: PlatformStat[]
  topPosts: TopPost[]
  allPosts: TopPost[]
  trends: TrendPoint[]
}

export interface GrowthData {
  growth: Array<Record<string, string | number>>
  platforms: string[]
}

export interface BestTimesData {
  bestTimes: { hour: number; dow: number; timeLabel: string; avgEngagement: number; postCount: number; totalEngagement: number }[]
  bestDays: { day: string; dow: number; avgEngagement: number; postCount: number }[]
  heatmap: { dow: number; hour: number; value: number }[]
}

export interface ContentTypesData {
  contentTypes: {
    type: string; count: number; avgLikes: number; avgComments: number
    avgShares: number; avgEngagement: number; avgReach: number; totalEngagement: number
  }[]
}

export interface ConnectedAccount {
  id: string
  accountId: string
  platform: string
  username: string
  displayName: string
  email?: string
  avatarUrl?: string
  followersCount: number
  connectionStatus: string
  connectedAt: string
  lastSyncedAt?: string
}

const SWR_OPTIONS: SWRConfiguration = {
  revalidateOnFocus: false,
  revalidateIfStale: true,
  refreshInterval: 120_000,
  dedupingInterval: 2_000,
  keepPreviousData: true,
}

// Lighter config for secondary lazy sections
const SWR_LAZY: SWRConfiguration = {
  revalidateOnFocus: false,
  revalidateIfStale: true,
  refreshInterval: 0,
  dedupingInterval: 2_000,
  keepPreviousData: true,
}

export function useAnalytics(range: string, platform: string, accountId?: string) {
  const main = useSWR<AnalyticsData>(
    `/api/v1/analytics?range=${range}&platform=${platform}${accountId ? `&account_id=${accountId}` : ""}`,
    fetcher,
    SWR_OPTIONS
  )

  // Secondary sections are lazy — only fetch after main data is ready
  const secondaryEnabled = !main.isLoading

  const growth = useSWR<GrowthData>(
    secondaryEnabled ? `/api/v1/analytics/growth?range=${range}&platform=${platform}${accountId ? `&account_id=${accountId}` : ""}` : null,
    fetcher,
    SWR_LAZY
  )

  const bestTimes = useSWR<BestTimesData>(
    secondaryEnabled ? `/api/v1/analytics/best-times?range=${range}&platform=${platform}${accountId ? `&account_id=${accountId}` : ""}` : null,
    fetcher,
    SWR_LAZY
  )

  const contentTypes = useSWR<ContentTypesData>(
    secondaryEnabled ? `/api/v1/analytics/content-types?range=${range}&platform=${platform}${accountId ? `&account_id=${accountId}` : ""}` : null,
    fetcher,
    SWR_LAZY
  )

  async function mutate() {
    await Promise.all([
      main.mutate(),
      growth.mutate(),
      bestTimes.mutate(),
      contentTypes.mutate(),
    ])
  }

  return {
    data: main.data,
    error: main.error,
    // isLoading: true only on first load; isValidating: true on any background revalidation
    isLoading: main.isLoading,
    isValidating: main.isValidating,
    mutate,
    growthData: growth.data?.growth ?? [],
    growthLoading: growth.isLoading || growth.isValidating,
    bestTimes: bestTimes.data ?? null,
    bestTimesLoading: bestTimes.isLoading || bestTimes.isValidating,
    contentTypes: contentTypes.data?.contentTypes ?? [],
    contentTypesLoading: contentTypes.isLoading || contentTypes.isValidating,
  }
}

export function useConnectData() {
  const { data, error, isLoading, mutate } = useSWR<ConnectedAccount[]>(
    "/api/v1/social/accounts",
    fetcher,
    { ...SWR_OPTIONS, refreshInterval: 60_000 }
  )

  return {
    accounts: data ?? [],
    error,
    isLoading,
    mutate,
  }
}
