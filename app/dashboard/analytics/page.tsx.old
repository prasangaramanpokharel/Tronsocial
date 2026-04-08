"use client"

import { useState, useCallback, useMemo } from "react"
import { useAnalytics } from "@/hooks/analytics/analytics"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  TrendingUp, TrendingDown, Users, Heart, MessageSquare, Share2,
  Eye, BarChart2, RefreshCw, ThumbsUp, Newspaper, ArrowUpDown,
  CalendarDays, ImageIcon, Trophy, Download, Printer,
  Clock, Film, Type,
} from "lucide-react"
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Cell,
} from "recharts"
import {
  ChartContainer, ChartTooltip, ChartTooltipContent,
  ChartLegend, ChartLegendContent, type ChartConfig,
} from "@/components/ui/chart"
import { formatCompactNumber, formatPercentage } from "@/utils/formatting"
import { PlatformIcon } from "@/components/icons/platform-icons"
import { useAccounts } from "@/contexts/accountsContext"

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
  reach: number; impressions: number; saved?: number; totalInteractions?: number
}

interface TrendPoint {
  date: string; facebook: number; instagram: number; tiktok: number; youtube: number
  [key: string]: string | number
}

interface AnalyticsData {
  metrics: AnalyticsMetrics
  platformStats: PlatformStat[]
  topPosts: TopPost[]
  allPosts: TopPost[]
  trends: TrendPoint[]
}

type PostSortKey = "date" | "reactions" | "reach" | "impressions" | "comments"
type ChartMetric = "engagement" | "impressions" | "reach"

interface MetricCard {
  name: string
  value: number
  change: number
  icon: typeof Heart
  color: string
  bg: string
  isPercentage?: boolean
}

const platformDisplayNames: Record<string, string> = {
  facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube",
}

const platformColors: Record<string, string> = {
  facebook: "#1877F2", instagram: "#E1306C", tiktok: "#010101", youtube: "#FF0000",
}

const chartConfig: ChartConfig = {
  facebook:  { label: "Facebook",  color: "#1877F2" },
  instagram: { label: "Instagram", color: "#E1306C" },
  tiktok:    { label: "TikTok",    color: "#6d28d9" },
  youtube:   { label: "YouTube",   color: "#FF0000" },
}

const DAY_NAMES = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
const HOUR_LABELS = Array.from({ length: 24 }, (_, h) =>
  h === 0 ? "12am" : h < 12 ? `${h}am` : h === 12 ? "12pm" : `${h - 12}pm`
)

function exportPostsCSV(posts: TopPost[]) {
  const header = ["id","platform","published_at","content","likes","comments","shares","reach","impressions","saved","total_interactions"]
  const rows = posts.map((p) => [
    p.id, p.platform,
    p.publishedAt ? new Date(p.publishedAt).toISOString() : "",
    `"${p.content.replace(/"/g, '""')}"`,
    p.likes, p.comments, p.shares, p.reach, p.impressions,
    p.saved ?? 0, p.totalInteractions ?? 0,
  ])
  const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n")
  const blob = new Blob([csv], { type: "text/csv" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url; a.download = "posts-analytics.csv"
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
  const [postSort, setPostSort] = useState<PostSortKey>("date")

  const { accounts, isLoading: accountsLoading } = useAccounts()
  const connectedPlatforms = Array.from(new Set(accounts.map((a) => a.platform)))
  
  // Filter accounts by selected platform
  const accountsForPlatform = platformFilter === "all" 
    ? accounts 
    : accounts.filter((a) => a.platform === platformFilter)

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

  // Show skeletons both on first load and when re-fetching due to range/platform change
  const metricsLoading = isLoading || isValidating

  const error = analyticsError
    ? analyticsError instanceof Error && /^HTTP \d+$/.test(analyticsError.message)
      ? "Unable to load analytics right now. Showing last known data."
      : analyticsError instanceof Error
        ? analyticsError.message
        : "Failed to load analytics"
    : null

  const mergedPlatformStats = (data?.platformStats && data.platformStats.length > 0)
    ? data.platformStats
    : connectedPlatforms.map((p) => {
        const accts = accounts.filter((a) => a.platform === p)
        const followers = accts.reduce((sum, a) => sum + (a.followersCount ?? 0), 0)
        return { platform: p, followers, engagement: 0, reach: 0, views: 0 }
      })

  const [syncError, setSyncError] = useState<string | null>(null)

  const handleRefresh = useCallback(async () => {
    setIsSyncing(true); setSyncMessage(null); setSyncError(null)
    try {
      const res = await fetch("/api/v1/sync", { method: "POST", credentials: "include" })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error || `Sync failed (${res.status})`)
      setSyncMessage(`Synced ${body.synced} account${body.synced !== 1 ? "s" : ""}${body.failed > 0 ? `, ${body.failed} failed` : ""}`)
      setTimeout(() => setSyncMessage(null), 5000)
    } catch (err: unknown) {
      setSyncError(err instanceof Error ? err.message : "Sync failed")
    } finally { setIsSyncing(false) }
    await mutateAnalytics()
  }, [mutateAnalytics])

   const metricCards: MetricCard[] = data ? [
      { name: "Likes",       value: data.metrics.likes,       change: data.metrics.likesChange,     icon: Heart,        color: "text-pink-500",   bg: "bg-pink-500/10" },
      { name: "Comments",    value: data.metrics.comments,    change: data.metrics.commentsChange,  icon: MessageSquare, color: "text-blue-500",  bg: "bg-blue-500/10" },
      { name: "Shares",      value: data.metrics.shares,      change: data.metrics.sharesChange,    icon: Share2,       color: "text-green-500",  bg: "bg-green-500/10" },
      { name: "Followers",   value: data.metrics.followers,   change: data.metrics.followersChange, icon: Users,        color: "text-purple-500", bg: "bg-purple-500/10" },
      { name: "Reach",       value: data.metrics.reach,       change: 0,                            icon: Eye,          color: "text-orange-500", bg: "bg-orange-500/10" },
      { name: "Impressions", value: data.metrics.impressions, change: 0,                            icon: BarChart2,    color: "text-cyan-500",   bg: "bg-cyan-500/10" },
      { name: "Views",       value: data.metrics.views,       change: 0,                            icon: Film,         color: "text-red-500",    bg: "bg-red-500/10" },
      { name: "Media Views", value: data.metrics.mediaViews,       change: 0,                            icon: Film,         color: "text-amber-500",  bg: "bg-amber-500/10" },
      { name: "Media Views Unique", value: data.metrics.mediaViewsUnique, change: 0,             icon: Users,        color: "text-lime-500",   bg: "bg-lime-500/10" },
      { name: "Engagement Rate", value: data.metrics.engagementRate, change: 0, icon: TrendingUp, color: "text-indigo-500", bg: "bg-indigo-500/10", isPercentage: true },
    ] : []

  const rangeLabel = timeRange === "1d" ? "today" : timeRange === "7d" ? "7 days" : timeRange === "14d" ? "14 days" : timeRange === "28d" ? "28 days" : timeRange === "30d" ? "30 days" : "90 days"

  const chartTrends = useMemo((): TrendPoint[] => {
    if (chartMetric === "engagement" && (data?.trends?.length ?? 0) > 0) return data?.trends ?? []
    const posts = data?.allPosts ?? []
    if (posts.length === 0) return []
    type DayRow = Record<string, number>
    const dayMap: Record<string, DayRow> = {}
    for (const post of posts) {
      const day = post.publishedAt.slice(0, 10)
      if (!dayMap[day]) dayMap[day] = { facebook: 0, instagram: 0, tiktok: 0, youtube: 0 }
      let value = 0
      if (chartMetric === "engagement") value = post.likes + post.comments + post.shares
      else if (chartMetric === "impressions") value = post.impressions
      else value = post.reach
      dayMap[day][post.platform] = (dayMap[day][post.platform] ?? 0) + value
    }
    return Object.entries(dayMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, vals]) => ({
        date,
        facebook: vals.facebook ?? 0, instagram: vals.instagram ?? 0,
        tiktok: vals.tiktok ?? 0, youtube: vals.youtube ?? 0,
      }))
  }, [data, chartMetric])

  const growthRate = useMemo(() => {
    if (chartTrends.length < 2) return null
    const mid = Math.floor(chartTrends.length / 2)
    const sum = (rows: typeof chartTrends) =>
      rows.reduce((acc, row) =>
        acc + (platformFilter === "all"
          ? row.facebook + row.instagram + row.tiktok + row.youtube
          : (row[platformFilter] as number | undefined) ?? 0), 0)
    const prev = sum(chartTrends.slice(0, mid))
    const curr = sum(chartTrends.slice(mid))
    if (prev === 0 && curr === 0) return null
    if (prev === 0) return 100
    return Math.round(((curr - prev) / prev) * 100)
  }, [chartTrends, platformFilter])

  const activeLines = platformFilter === "all"
    ? (connectedPlatforms.length > 0 ? connectedPlatforms : ["facebook","instagram","tiktok","youtube"])
    : [platformFilter]
  const linesWithData = activeLines.filter((p) =>
    chartTrends.some((t) => ((t[p] as number | undefined) ?? 0) > 0))
  const chartLines = linesWithData.length > 0 ? linesWithData : activeLines

  const growthPlatforms = growthData.length > 0
    ? Array.from(new Set(growthData.flatMap((row) => Object.keys(row).filter((k) => k !== "date"))))
    : connectedPlatforms

  // Get selected account details for display
  const selectedAccount = accountFilter !== "all" 
    ? accounts.find((a) => a.accountId === accountFilter)
    : null

  return (
    <div className="p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header Section */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
              {selectedAccount ? (
                <p className="text-sm text-muted-foreground mt-0.5">
                  <span className="flex items-center gap-2">
                    {selectedAccount.platform && <PlatformIcon platform={selectedAccount.platform} size={16} />}
                    <span>{selectedAccount.displayName}</span>
                  </span>
                </p>
              ) : (
                <p className="text-sm text-muted-foreground mt-0.5">Track performance across your connected accounts</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {data?.allPosts && data.allPosts.length > 0 && (
              <>
                <Button variant="outline" size="sm" onClick={() => exportPostsCSV(data.allPosts)}>
                  <Download className="mr-1.5 h-3.5 w-3.5" />
                  Export CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => typeof window !== "undefined" && window.print()}>
                  <Printer className="mr-1.5 h-3.5 w-3.5" />
                  Print
                </Button>
              </>
            )}

            <Button variant="outline" size="sm" onClick={handleRefresh} disabled={metricsLoading || isSyncing}>
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isSyncing || metricsLoading ? "animate-spin" : ""}`} />
              {isSyncing ? "Syncing…" : "Sync & Refresh"}
            </Button>
            </div>
          </div>

          {/* Account/Page Selector - Prominent Display */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Select Page</p>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
                <button
                  onClick={() => setPlatformFilter("all")}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    platformFilter === "all" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                >All Platforms</button>
                {accountsLoading && connectedPlatforms.length === 0 ? (
                  <div className="flex items-center gap-1 px-2">
                    <div className="h-5 w-16 rounded bg-muted animate-pulse" />
                    <div className="h-5 w-16 rounded bg-muted animate-pulse" />
                  </div>
                ) : connectedPlatforms.map((p) => (
                  <button
                    key={p}
                    onClick={() => { setPlatformFilter(p); setAccountFilter("all") }}
                    className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                      platformFilter === p ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <PlatformIcon platform={p} size={14} />
                    <span>{platformDisplayNames[p] ?? p}</span>
                  </button>
                ))}
              </div>

              {accountsForPlatform.length > 0 && (
                <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
                  <button
                    onClick={() => setAccountFilter("all")}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      accountFilter === "all" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >All Accounts</button>
                  {accountsForPlatform.map((account) => (
                    <button
                      key={account.id}
                      onClick={() => setAccountFilter(account.accountId)}
                      className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors truncate max-w-[200px] ${
                        accountFilter === account.accountId ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                      }`}
                      title={account.displayName}
                    >
                      <span className="truncate">{account.displayName}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

           {/* Time Range Selector */}
           <div className="space-y-2">
             <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Time Range</p>
             <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
               {(["1d","7d","14d","28d","30d","90d"] as const).map((r) => (
                 <button
                   key={r}
                   onClick={() => setTimeRange(r)}
                   className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                     timeRange === r ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                   }`}
                 >{r === "1d" ? "Today" : r === "7d" ? "7D" : r === "14d" ? "14D" : r === "28d" ? "28D" : r === "30d" ? "30D" : "90D"}</button>
               ))}
             </div>
           </div>
        </div>

      {syncMessage && (
        <div className="rounded-lg border border-green-500/50 bg-green-500/10 p-4 text-sm text-green-700 dark:text-green-400">
          {syncMessage}
        </div>
      )}
      {(error || syncError) && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
          {error ?? syncError}
        </div>
      )}

      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
        {metricsLoading
          ? Array.from({ length: 7 }).map((_, i) => (
              <Card key={i} className="overflow-hidden">
                <CardContent className="p-4">
                  <div className="h-3 w-16 rounded bg-muted animate-pulse mb-3" />
                  <div className="h-7 w-14 rounded bg-muted animate-pulse mb-2" />
                  <div className="h-3 w-12 rounded bg-muted animate-pulse" />
                </CardContent>
              </Card>
            ))
          : metricCards.map((metric) => (
              <Card key={metric.name} className="overflow-hidden">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-medium text-muted-foreground">{metric.name}</p>
                    <div className={`h-7 w-7 rounded-lg ${metric.bg} flex items-center justify-center`}>
                      <metric.icon className={`h-3.5 w-3.5 ${metric.color}`} />
                    </div>
                  </div>
                  <div className="text-xl font-bold">
                    {metric.isPercentage 
                      ? `${metric.value.toFixed(1)}%` 
                      : formatCompactNumber(metric.value)}
                  </div>
                  {metric.change !== 0 && (
                    <div className="flex items-center gap-1 mt-1">
                      {metric.change >= 0
                        ? <TrendingUp className="h-3 w-3 text-green-500" />
                        : <TrendingDown className="h-3 w-3 text-destructive" />}
                      <span className={`text-xs ${metric.change >= 0 ? "text-green-500" : "text-destructive"}`}>
                        {metric.change >= 0 ? "+" : ""}{formatPercentage(metric.change)}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="min-w-0">
                <CardTitle className="text-base flex items-center gap-2 flex-wrap">
                  Engagement Over Time
                  {growthRate !== null && (
                    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded-full ${
                      growthRate >= 0 ? "bg-green-500/15 text-green-600 dark:text-green-400" : "bg-destructive/15 text-destructive"
                    }`}>
                      {growthRate >= 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                      {growthRate >= 0 ? "+" : ""}{growthRate}%
                    </span>
                  )}
                </CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  Daily {chartMetric} · last {rangeLabel}
                  {platformFilter !== "all" && <span className="ml-1">· {platformDisplayNames[platformFilter] ?? platformFilter} only</span>}
                </CardDescription>
              </div>
              <div className="flex items-center gap-1 rounded-lg border bg-muted/40 p-1 self-start shrink-0">
                {(["engagement","impressions","reach"] as ChartMetric[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => setChartMetric(m)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                      chartMetric === m ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >{m}</button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {metricsLoading ? (
              <div className="h-[280px] flex items-center justify-center">
                <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              </div>
            ) : chartTrends.length === 0 ? (
              <div className="h-[280px] flex flex-col items-center justify-center text-center gap-2">
                <BarChart2 className="h-10 w-10 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">No {chartMetric} data for this period</p>
                <p className="text-xs text-muted-foreground">Connect an account and publish posts to see analytics here</p>
              </div>
            ) : (
              <ChartContainer config={chartConfig} className="h-[280px] w-full">
                <LineChart data={chartTrends} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false}
                    tickFormatter={(v) => new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    className="fill-muted-foreground" />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false}
                    tickFormatter={(v) => formatCompactNumber(v)} className="fill-muted-foreground" />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  {chartLines.map((platform) => (
                    <Line key={platform} type="monotone" dataKey={platform}
                      stroke={chartConfig[platform]?.color ?? platformColors[platform] ?? "#888"}
                      strokeWidth={2.5}
                      dot={chartTrends.length <= 14 ? { r: 3.5, fill: chartConfig[platform]?.color ?? platformColors[platform] ?? "#888" } : false}
                      activeDot={{ r: 5 }} />
                  ))}
                </LineChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground px-0.5">By Platform</h2>
          {metricsLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Card key={i}><CardContent className="p-4"><div className="h-16 w-full rounded bg-muted animate-pulse" /></CardContent></Card>
            ))
          ) : mergedPlatformStats.length === 0 ? (
            <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">No platform data available.<br />Connect an account to get started.</CardContent></Card>
          ) : mergedPlatformStats.map((stat) => (
            <Card key={stat.platform} className="overflow-hidden">
              <CardContent className="p-4">
                <div className="flex items-center gap-3 mb-3">
                  <div className="h-9 w-9 rounded-lg flex items-center justify-center"
                    style={{ backgroundColor: `${platformColors[stat.platform] ?? "#888"}15` }}>
                    <PlatformIcon platform={stat.platform} size={24} />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{platformDisplayNames[stat.platform] ?? stat.platform}</p>
                    <p className="text-xs text-muted-foreground">{formatCompactNumber(stat.followers)} followers</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-md bg-muted/50 p-2">
                    <p className="text-xs text-muted-foreground">Engagement</p>
                    <p className="text-sm font-semibold">{formatPercentage(stat.engagement)}</p>
                  </div>
                  <div className="rounded-md bg-muted/50 p-2">
                    <p className="text-xs text-muted-foreground">{stat.platform === "youtube" ? "Views" : "Reach"}</p>
                    <p className="text-sm font-semibold">{formatCompactNumber(stat.platform === "youtube" ? stat.views : stat.reach)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {(growthLoading || growthData.length > 0) && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="h-4 w-4 text-purple-500" />
              Followers Growth
            </CardTitle>
            <CardDescription className="text-xs">Follower count over time · last {rangeLabel}</CardDescription>
          </CardHeader>
          <CardContent>
            {growthLoading ? (
              <div className="h-[220px] flex items-center justify-center">
                <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              </div>
            ) : (
            <ChartContainer config={chartConfig} className="h-[220px] w-full">
              <LineChart data={growthData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickLine={false} axisLine={false}
                  tickFormatter={(v) => new Date(v).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                  className="fill-muted-foreground" />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false}
                  tickFormatter={(v) => formatCompactNumber(v)} className="fill-muted-foreground" />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                {growthPlatforms.map((p) => (
                  <Line key={p} type="monotone" dataKey={p}
                    stroke={chartConfig[p]?.color ?? platformColors[p] ?? "#888"}
                    strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                ))}
              </LineChart>
            </ChartContainer>
            )}
          </CardContent>
        </Card>
      )}

      {(bestTimesLoading || (bestTimes && (
        bestTimes.bestTimes.some((t) => t.avgEngagement > 0) ||
        bestTimes.bestDays.some((d) => d.avgEngagement > 0)
      ))) && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-500" />
                Best Times to Post
              </CardTitle>
              <CardDescription className="text-xs">Based on engagement from published posts</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {bestTimesLoading ? (
                <div className="space-y-3 py-2">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-8 rounded bg-muted animate-pulse" />
                  ))}
                </div>
              ) : (
              <>
              {bestTimes!.bestTimes.filter((t) => t.avgEngagement > 0).slice(0, 5).map((t, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    i === 0 ? "bg-amber-500/20 text-amber-600" :
                    i === 1 ? "bg-slate-400/20 text-slate-500" :
                    i === 2 ? "bg-orange-400/20 text-orange-600" : "bg-muted text-muted-foreground"
                  }`}>#{i + 1}</div>
                  <div className="flex-1">
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-medium">{HOUR_LABELS[t.hour]}</span>
                      <span className="text-xs text-muted-foreground">{formatCompactNumber(t.avgEngagement)} avg</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-500"
                        style={{ width: `${Math.min(100, (t.avgEngagement / (bestTimes!.bestTimes[0]?.avgEngagement || 1)) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
              {bestTimes!.bestTimes.filter((t) => t.avgEngagement > 0).length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">Publish more posts to see best times</p>
              )}
              </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-green-500" />
                Best Days to Post
              </CardTitle>
              <CardDescription className="text-xs">Average engagement by day of week</CardDescription>
            </CardHeader>
            <CardContent>
              {bestTimesLoading ? (
                <div className="h-[180px] flex items-center justify-center">
                  <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                </div>
              ) : bestTimes!.bestDays.length > 0 ? (
                <ChartContainer config={{ engagement: { label: "Avg Engagement", color: "#22c55e" } }} className="h-[180px] w-full">
                  <BarChart data={[...bestTimes!.bestDays].sort((a, b) => a.dow - b.dow)} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
                    <XAxis dataKey="day" tick={{ fontSize: 10 }} tickLine={false} axisLine={false}
                      tickFormatter={(v) => v} className="fill-muted-foreground" />
                    <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false}
                      tickFormatter={(v) => formatCompactNumber(v)} className="fill-muted-foreground" />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar dataKey="avgEngagement" name="Avg Engagement" radius={[4,4,0,0]}>
                      {[...bestTimes!.bestDays].sort((a, b) => a.dow - b.dow).map((entry, index) => (
                        <Cell key={`cell-${index}`}
                          fill={entry.avgEngagement === Math.max(...bestTimes!.bestDays.map((d) => d.avgEngagement)) ? "#22c55e" : "#86efac"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ChartContainer>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-8">Publish more posts to see best days</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {(contentTypesLoading || contentTypes.some((ct) => ct.count > 0)) && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-orange-500" />
              Content Type Performance
            </CardTitle>
            <CardDescription className="text-xs">Average engagement by content type — video, image, or text only</CardDescription>
          </CardHeader>
          <CardContent>
            {contentTypesLoading ? (
              <div className="grid gap-4 sm:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-40 rounded-xl bg-muted animate-pulse" />
                ))}
              </div>
            ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              {contentTypes.filter((ct) => ct.count > 0).map((ct) => {
                const Icon = ct.type === "video" ? Film : ct.type === "image" ? ImageIcon : Type
                const color = ct.type === "video" ? "text-purple-500" : ct.type === "image" ? "text-blue-500" : "text-green-500"
                const bg = ct.type === "video" ? "bg-purple-500/10" : ct.type === "image" ? "bg-blue-500/10" : "bg-green-500/10"
                return (
                  <div key={ct.type} className={`rounded-xl border p-4 ${bg}`}>
                    <div className="flex items-center gap-2 mb-3">
                      <div className={`rounded-lg p-1.5 bg-background`}>
                        <Icon className={`h-4 w-4 ${color}`} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold capitalize">{ct.type}</p>
                        <p className="text-xs text-muted-foreground">{ct.count} posts</p>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground flex items-center gap-1"><Heart className="h-3 w-3 text-pink-500" />Likes</span>
                        <span className="font-semibold">{formatCompactNumber(ct.avgLikes)}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground flex items-center gap-1"><MessageSquare className="h-3 w-3 text-blue-500" />Comments</span>
                        <span className="font-semibold">{formatCompactNumber(ct.avgComments)}</span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground flex items-center gap-1"><Share2 className="h-3 w-3 text-green-500" />Shares</span>
                        <span className="font-semibold">{formatCompactNumber(ct.avgShares)}</span>
                      </div>
                      <div className="pt-1 border-t flex justify-between text-xs">
                        <span className="text-muted-foreground flex items-center gap-1"><TrendingUp className="h-3 w-3 text-purple-500" />Total</span>
                        <span className={`font-bold ${color}`}>{formatCompactNumber(ct.avgEngagement)}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
            )}
          </CardContent>
        </Card>
      )}

      {!metricsLoading && (data?.topPosts ?? []).length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-500" />
              Top Posts
              <Badge variant="secondary" className="text-xs font-normal">{(data?.topPosts ?? []).length}</Badge>
            </CardTitle>
            <CardDescription className="text-xs">Highest engagement posts in the selected period</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              {(data?.topPosts ?? []).map((post, idx) => {
                const totalEng = post.likes + post.comments + post.shares
                const isYouTube = post.platform === "youtube"
                const pubDate = post.publishedAt
                  ? new Date(post.publishedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })
                  : "—"
                return (
                  <div key={post.id} className="flex items-start gap-4 px-6 py-3 hover:bg-muted/30 transition-colors">
                    <div className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold mt-0.5 ${
                      idx === 0 ? "bg-amber-500/20 text-amber-600" :
                      idx === 1 ? "bg-slate-400/20 text-slate-500" :
                      idx === 2 ? "bg-orange-400/20 text-orange-600" : "bg-muted text-muted-foreground"
                    }`}>{idx + 1}</div>
                    <div className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                      style={{ backgroundColor: `${platformColors[post.platform] ?? "#888"}15` }}>
                      <PlatformIcon platform={post.platform} size={18} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                        <span className="text-[10px] font-medium" style={{ color: platformColors[post.platform] }}>
                          {platformDisplayNames[post.platform] ?? post.platform}
                        </span>
                        <span className="text-[10px] text-muted-foreground">{pubDate}</span>
                      </div>
                      <p className="text-sm leading-snug line-clamp-1">
                        {post.content
                          ? <span className="text-foreground">{post.content}</span>
                          : <span className="text-muted-foreground italic">No caption</span>}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1"><ThumbsUp className="h-3 w-3 text-pink-500" />{formatCompactNumber(post.likes)}</span>
                      <span className="flex items-center gap-1"><MessageSquare className="h-3 w-3 text-blue-500" />{formatCompactNumber(post.comments)}</span>
                      {!isYouTube && <span className="flex items-center gap-1"><Share2 className="h-3 w-3 text-green-500" />{formatCompactNumber(post.shares)}</span>}
                      <span className="flex items-center gap-1 font-semibold text-purple-600"><TrendingUp className="h-3 w-3 text-purple-500" />{formatCompactNumber(totalEng)}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Newspaper className="h-4 w-4 text-muted-foreground" />
                All Posts
                {!metricsLoading && (
                  <Badge variant="secondary" className="text-xs font-normal">{(data?.allPosts ?? []).length}</Badge>
                )}
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Published posts{platformFilter !== "all" && <span className="ml-1">· {platformDisplayNames[platformFilter] ?? platformFilter} only</span>}
              </CardDescription>
            </div>
            <div className="flex items-center gap-1 rounded-lg border bg-muted/40 p-1 self-start">
              <ArrowUpDown className="h-3 w-3 text-muted-foreground ml-1 shrink-0" />
              {([
                { key: "date",        label: "Newest"      },
                { key: "reactions",   label: "Reactions"   },
                { key: "reach",       label: "Reach"       },
                { key: "impressions", label: "Impressions" },
                { key: "comments",    label: "Comments"    },
              ] as { key: PostSortKey; label: string }[]).map(({ key, label }) => (
                <button key={key} onClick={() => setPostSort(key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    postSort === key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}>{label}</button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {metricsLoading ? (
            <div className="space-y-0 divide-y px-6 pb-6 pt-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="py-4 flex items-start gap-4">
                  <div className="h-10 w-10 rounded-lg bg-muted animate-pulse shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-3/4 rounded bg-muted animate-pulse" />
                    <div className="h-3 w-1/2 rounded bg-muted animate-pulse" />
                    <div className="flex gap-3 mt-2">{Array.from({ length: 5 }).map((_, j) => <div key={j} className="h-6 w-16 rounded bg-muted animate-pulse" />)}</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (data?.allPosts ?? []).length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center gap-2 px-6">
              <Newspaper className="h-10 w-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No published posts yet</p>
              <p className="text-xs text-muted-foreground">Posts you publish will appear here with their stats</p>
            </div>
          ) : (
            <div className="divide-y">
              {[...(data?.allPosts ?? [])]
                .sort((a, b) => {
                  if (postSort === "date") return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
                  if (postSort === "reactions") return b.likes - a.likes
                  if (postSort === "reach") return b.reach - a.reach
                  if (postSort === "impressions") return b.impressions - a.impressions
                  if (postSort === "comments") return b.comments - a.comments
                  return 0
                })
                .map((post) => {
                  const totalReactions = post.likes + post.comments + (post.platform !== "youtube" ? post.shares : 0)
                  const isYouTube = post.platform === "youtube"
                  const isInstagram = post.platform === "instagram"
                  const hasMedia = post.mediaUrls?.length > 0
                  const pubDate = post.publishedAt
                    ? new Date(post.publishedAt).toLocaleDateString("en-US", {
                        month: "short", day: "numeric", year: "numeric",
                        hour: "2-digit", minute: "2-digit",
                      })
                    : "—"
                  return (
                    <div key={post.id} className="flex items-start gap-4 px-6 py-4 hover:bg-muted/30 transition-colors">
                      <div className="h-10 w-10 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                        style={{ backgroundColor: `${platformColors[post.platform] ?? "#888"}15` }}>
                        {hasMedia
                          ? <ImageIcon className="h-4 w-4" style={{ color: platformColors[post.platform] ?? "#888" }} />
                          : <PlatformIcon platform={post.platform} size={20} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge variant="outline" className="text-[10px] h-4 px-1.5 gap-1"
                            style={{ borderColor: `${platformColors[post.platform] ?? "#888"}50`, color: platformColors[post.platform] ?? "#888" }}>
                            <PlatformIcon platform={post.platform} size={10} />
                            {platformDisplayNames[post.platform] ?? post.platform}
                          </Badge>
                          <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                            <CalendarDays className="h-3 w-3" />{pubDate}
                          </span>
                        </div>
                        <p className="text-sm line-clamp-2 mb-2.5 leading-snug">
                          {post.content
                            ? <span className="text-foreground">{post.content}</span>
                            : <span className="text-muted-foreground italic">No caption</span>}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <div className="flex items-center gap-1 rounded-md bg-pink-500/10 px-2 py-1">
                            <ThumbsUp className="h-3 w-3 text-pink-500" />
                            <span className="text-xs font-semibold text-pink-600 dark:text-pink-400">{formatCompactNumber(post.likes)}</span>
                            <span className="text-[10px] text-muted-foreground">{isYouTube || isInstagram ? "likes" : "reactions"}</span>
                          </div>
                          <div className="flex items-center gap-1 rounded-md bg-blue-500/10 px-2 py-1">
                            <MessageSquare className="h-3 w-3 text-blue-500" />
                            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">{formatCompactNumber(post.comments)}</span>
                            <span className="text-[10px] text-muted-foreground">comments</span>
                          </div>
                          {!isYouTube && (
                            <div className="flex items-center gap-1 rounded-md bg-green-500/10 px-2 py-1">
                              <Share2 className="h-3 w-3 text-green-500" />
                              <span className="text-xs font-semibold text-green-600 dark:text-green-400">{formatCompactNumber(post.shares)}</span>
                              <span className="text-[10px] text-muted-foreground">{isInstagram ? "saves" : "shares"}</span>
                            </div>
                          )}
                          {(isYouTube ? post.impressions > 0 : post.reach > 0) && (
                            <div className="flex items-center gap-1 rounded-md bg-orange-500/10 px-2 py-1">
                              <Eye className="h-3 w-3 text-orange-500" />
                              <span className="text-xs font-semibold text-orange-600 dark:text-orange-400">
                                {formatCompactNumber(isYouTube ? post.impressions : post.reach)}
                              </span>
                              <span className="text-[10px] text-muted-foreground">{isYouTube ? "views" : "reach"}</span>
                            </div>
                          )}
                          {!isYouTube && post.impressions > 0 && (
                            <div className="flex items-center gap-1 rounded-md bg-cyan-500/10 px-2 py-1">
                              <BarChart2 className="h-3 w-3 text-cyan-500" />
                              <span className="text-xs font-semibold text-cyan-600 dark:text-cyan-400">{formatCompactNumber(post.impressions)}</span>
                              <span className="text-[10px] text-muted-foreground">impressions</span>
                            </div>
                          )}
                          {totalReactions > 0 && (
                            <div className="flex items-center gap-1 rounded-md bg-purple-500/10 px-2 py-1 ml-auto">
                              <TrendingUp className="h-3 w-3 text-purple-500" />
                              <span className="text-xs font-semibold text-purple-600 dark:text-purple-400">{formatCompactNumber(totalReactions)}</span>
                              <span className="text-[10px] text-muted-foreground">total engagement</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
            </div>
          )}
        </CardContent>
      </Card>
      </div>
    </div>
  )
}
