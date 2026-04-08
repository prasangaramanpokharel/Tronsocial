"use client"

import { useState, useCallback } from "react"
import { useAnalytics } from "@/hooks/analytics/analytics"
import { useAccounts } from "@/contexts/accountsContext"
import { MetricsCache } from "@/lib/cache/metrics"
import {
  AnalyticsHeader,
  AnalyticsFilters,
  MetricsCards,
  EngagementChart,
  PlatformStats,
  TopPostsList,
  AllPostsList,
  BestTimesCard,
  BestDaysCard,
  ContentTypePerformance,
  FollowersGrowthChart,
} from "@/components/analytics"
import {
  Heart,
  MessageSquare,
  Share2,
  Users,
  Eye,
  BarChart2,
  Film,
  Type,
  TrendingUp,
} from "lucide-react"
import type { MetricCard, AnalyticsPageData, ChartMetric, TopPost } from "@/types/analytics"

function exportPostsCSV(posts: TopPost[]) {
  const header = ["id", "platform", "published_at", "content", "likes", "comments", "shares", "reach", "impressions", "saved", "total_interactions"]
  const rows = posts.map((p) => [
    p.id,
    p.platform,
    p.publishedAt ? new Date(p.publishedAt).toISOString() : "",
    `"${p.content.replace(/"/g, '""')}"`,
    p.likes,
    p.comments,
    p.shares,
    p.reach,
    p.impressions,
    p.saved ?? 0,
    p.totalInteractions ?? 0,
  ])
  const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n")
  const blob = new Blob([csv], { type: "text/csv" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = "posts-analytics.csv"
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export default function AnalyticsPage() {
  const [timeRange, setTimeRange] = useState<"1d" | "7d" | "14d" | "28d" | "30d" | "90d">("7d")
  const [platformFilter, setPlatformFilter] = useState<string>("all")
  const [accountFilter, setAccountFilter] = useState<string>("all")
  const [chartMetric, setChartMetric] = useState<ChartMetric>("engagement")
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncMessage, setSyncMessage] = useState<string | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)

  const { accounts, isLoading: accountsLoading } = useAccounts()
  const connectedPlatforms = Array.from(new Set(accounts.map((a) => a.platform)))

  const accountsForPlatform = platformFilter === "all" ? accounts : accounts.filter((a) => a.platform === platformFilter)

  const {
    data,
    error: analyticsError,
    isLoading,
    isValidating,
    mutate: mutateAnalytics,
    growthData,
    growthLoading,
    bestTimes,
    bestTimesLoading,
    contentTypes,
    contentTypesLoading,
  } = useAnalytics(timeRange, platformFilter, accountFilter !== "all" ? accountFilter : undefined)

  const metricsLoading = isLoading || isValidating

  const error = analyticsError
    ? analyticsError instanceof Error && /^HTTP \d+$/.test(analyticsError.message)
      ? "Unable to load analytics right now. Showing last known data."
      : analyticsError instanceof Error
        ? analyticsError.message
        : "Failed to load analytics"
    : null

  const mergedPlatformStats = data?.platformStats && data.platformStats.length > 0
    ? data.platformStats
    : connectedPlatforms.map((p) => {
        const accts = accounts.filter((a) => a.platform === p)
        const followers = accts.reduce((sum, a) => sum + (a.followersCount ?? 0), 0)
        return { platform: p, followers, engagement: 0, reach: 0, views: 0 }
      })

  const handleRefresh = useCallback(async () => {
    setIsSyncing(true)
    setSyncMessage(null)
    setSyncError(null)
    try {
      const res = await fetch("/api/v1/sync", { method: "POST", credentials: "include" })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error || `Sync failed (${res.status})`)
      
      // Invalidate cache after sync
      for (const account of accounts) {
        await MetricsCache.invalidateAccount(account.accountId)
      }
      
      setSyncMessage(`Synced ${body.synced} account${body.synced !== 1 ? "s" : ""}${body.failed > 0 ? `, ${body.failed} failed` : ""}`)
      setTimeout(() => setSyncMessage(null), 5000)
    } catch (err: unknown) {
      setSyncError(err instanceof Error ? err.message : "Sync failed")
    } finally {
      setIsSyncing(false)
    }
    await mutateAnalytics()
  }, [accounts, mutateAnalytics])

  const metricCards: MetricCard[] = data
    ? [
        { name: "Likes", value: data.metrics.likes, change: data.metrics.likesChange, icon: Heart, color: "text-pink-500", bg: "bg-pink-500/10" },
        { name: "Comments", value: data.metrics.comments, change: data.metrics.commentsChange, icon: MessageSquare, color: "text-blue-500", bg: "bg-blue-500/10" },
        { name: "Shares", value: data.metrics.shares, change: data.metrics.sharesChange, icon: Share2, color: "text-green-500", bg: "bg-green-500/10" },
        { name: "Followers", value: data.metrics.followers, change: data.metrics.followersChange, icon: Users, color: "text-purple-500", bg: "bg-purple-500/10" },
        { name: "Reach", value: data.metrics.reach, change: 0, icon: Eye, color: "text-orange-500", bg: "bg-orange-500/10" },
        { name: "Impressions", value: data.metrics.impressions, change: 0, icon: BarChart2, color: "text-cyan-500", bg: "bg-cyan-500/10" },
        { name: "Views", value: data.metrics.views, change: 0, icon: Film, color: "text-red-500", bg: "bg-red-500/10" },
      ]
    : []

  const selectedAccount = accountFilter !== "all" ? accounts.find((a) => a.accountId === accountFilter) : null

  return (
    <div className="p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <AnalyticsHeader
          selectedAccount={selectedAccount}
          isSyncing={isSyncing}
          isLoading={metricsLoading}
          hasData={!!data}
          onRefresh={handleRefresh}
          onExport={exportPostsCSV}
          topPosts={data?.topPosts ?? []}
        />

        {/* Messages */}
        {syncMessage && <div className="rounded-lg border border-green-500/50 bg-green-500/10 p-4 text-sm text-green-700 dark:text-green-400">{syncMessage}</div>}
        {(error || syncError) && <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">{error ?? syncError}</div>}

        {/* Filters */}
        <AnalyticsFilters
          timeRange={timeRange}
          onTimeRangeChange={setTimeRange}
          platformFilter={platformFilter}
          onPlatformChange={setPlatformFilter}
          accountFilter={accountFilter}
          onAccountChange={setAccountFilter}
          accountsLoading={accountsLoading}
          connectedPlatforms={connectedPlatforms}
          accountsForPlatform={accountsForPlatform}
        />

        {/* Metrics Cards */}
        <MetricsCards cards={metricCards} isLoading={metricsLoading} />

        {/* Charts Grid */}
        <div className="grid gap-6 lg:grid-cols-3">
          <EngagementChart
            trends={data?.trends ?? []}
            metric={chartMetric}
            onMetricChange={setChartMetric}
            platformFilter={platformFilter}
            connectedPlatforms={connectedPlatforms}
            isLoading={metricsLoading}
            timeRange={timeRange}
          />
          <PlatformStats stats={mergedPlatformStats} isLoading={metricsLoading} />
        </div>

        {/* Followers Growth */}
        {(growthLoading || growthData.length > 0) && (
          <FollowersGrowthChart growthData={growthData} connectedPlatforms={connectedPlatforms} isLoading={growthLoading} timeRange={timeRange} />
        )}

        {/* Best Times & Days Grid */}
        {(bestTimesLoading || (bestTimes && (bestTimes.bestTimes.some((t) => t.avgEngagement > 0) || bestTimes.bestDays.some((d) => d.avgEngagement > 0)))) && (
          <div className="grid gap-6 lg:grid-cols-2">
            <BestTimesCard bestTimes={bestTimes} isLoading={bestTimesLoading} />
            <BestDaysCard bestTimes={bestTimes} isLoading={bestTimesLoading} />
          </div>
        )}

        {/* Content Type Performance */}
        {(contentTypesLoading || contentTypes.some((ct) => ct.count > 0)) && (
          <ContentTypePerformance contentTypes={contentTypes} isLoading={contentTypesLoading} />
        )}

        {/* Top Posts */}
        {!metricsLoading && (data?.topPosts ?? []).length > 0 && <TopPostsList posts={data!.topPosts} />}

        {/* All Posts */}
        <AllPostsList posts={data?.allPosts ?? []} isLoading={metricsLoading} platformFilter={platformFilter} />
      </div>
    </div>
  )
}
