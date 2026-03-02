"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  TrendingUp,
  TrendingDown,
  Users,
  Heart,
  MessageSquare,
  Share2,
  Eye,
  BarChart2,
  RefreshCw,
} from "lucide-react"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
} from "recharts"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { formatCompactNumber, formatPercentage } from "@/utils/formatting"
import { PlatformIcon } from "@/components/icons/platform-icons"
import { useAccounts } from "@/contexts/AccountsContext"

interface AnalyticsMetrics {
  likes: number
  comments: number
  shares: number
  reach: number
  impressions: number
  followers: number
  views: number
  likesChange: number
  commentsChange: number
  sharesChange: number
  followersChange: number
}

interface PlatformStat {
  platform: string
  followers: number
  engagement: number
  reach: number
  views: number
}

interface TopPost {
  id: string
  content: string
  platform: string
  likes: number
  comments: number
  shares: number
  reach: number
}

interface TrendPoint {
  date: string
  facebook: number
  instagram: number
  tiktok: number
  youtube: number
}

interface AnalyticsData {
  metrics: AnalyticsMetrics
  platformStats: PlatformStat[]
  topPosts: TopPost[]
  trends: TrendPoint[]
}

// Platform brand colors
const platformColors: Record<string, string> = {
  facebook: "#1877F2",
  instagram: "#E1306C",
  tiktok: "#010101",
  youtube: "#FF0000",
}

// Platform chart config for shadcn chart
const chartConfig: ChartConfig = {
  facebook: { label: "Facebook", color: "#1877F2" },
  instagram: { label: "Instagram", color: "#E1306C" },
  tiktok: { label: "TikTok", color: "#6d28d9" }, // purple for visibility in light mode
  youtube: { label: "YouTube", color: "#FF0000" },
}

export default function AnalyticsPage() {
  const [timeRange, setTimeRange] = useState<"7d" | "30d" | "90d">("7d")
  const [platformFilter, setPlatformFilter] = useState<string>("all")
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSyncing, setIsSyncing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [syncMessage, setSyncMessage] = useState<string | null>(null)
  const { accounts } = useAccounts()

  const connectedPlatforms = Array.from(new Set(accounts.map((a) => a.platform)))

  const fetchAnalytics = useCallback(async (range: string, platform: string) => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/v1/analytics?range=${range}&platform=${platform}`, {
        credentials: "include",
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.message || `Request failed (${res.status})`)
      }
      const json: AnalyticsData = await res.json()
      setData(json)
    } catch (err: any) {
      setError(err.message ?? "Failed to load analytics")
    } finally {
      setIsLoading(false)
    }
  }, [])

  const handleRefresh = useCallback(async () => {
    setIsSyncing(true)
    setSyncMessage(null)
    setError(null)
    try {
      const res = await fetch("/api/v1/sync", { method: "POST", credentials: "include" })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.error || `Sync failed (${res.status})`)
      setSyncMessage(`Synced ${body.synced} account${body.synced !== 1 ? "s" : ""}${body.failed > 0 ? `, ${body.failed} failed` : ""}`)
    } catch (err: any) {
      setError(err.message ?? "Sync failed")
    } finally {
      setIsSyncing(false)
    }
    await fetchAnalytics(timeRange, platformFilter)
  }, [timeRange, platformFilter, fetchAnalytics])

  useEffect(() => {
    fetchAnalytics(timeRange, platformFilter)
  }, [timeRange, platformFilter, fetchAnalytics])

  const metricCards = data
    ? [
        {
          name: "Likes",
          value: data.metrics.likes,
          change: data.metrics.likesChange,
          icon: Heart,
          color: "text-pink-500",
          bg: "bg-pink-500/10",
        },
        {
          name: "Comments",
          value: data.metrics.comments,
          change: data.metrics.commentsChange,
          icon: MessageSquare,
          color: "text-blue-500",
          bg: "bg-blue-500/10",
        },
        {
          name: "Shares",
          value: data.metrics.shares,
          change: data.metrics.sharesChange,
          icon: Share2,
          color: "text-green-500",
          bg: "bg-green-500/10",
        },
        {
          name: "Followers",
          value: data.metrics.followers,
          change: data.metrics.followersChange,
          icon: Users,
          color: "text-purple-500",
          bg: "bg-purple-500/10",
        },
        {
          name: "Reach",
          value: data.metrics.reach,
          change: 0,
          icon: Eye,
          color: "text-orange-500",
          bg: "bg-orange-500/10",
        },
        {
          name: "Impressions",
          value: data.metrics.impressions,
          change: 0,
          icon: BarChart2,
          color: "text-cyan-500",
          bg: "bg-cyan-500/10",
        },
        {
          name: "Views",
          value: data.metrics.views,
          change: 0,
          icon: Eye,
          color: "text-red-500",
          bg: "bg-red-500/10",
        },
      ]
    : []

  const rangeLabel = timeRange === "7d" ? "7 days" : timeRange === "30d" ? "30 days" : "90 days"

  const activeLines =
    platformFilter === "all"
      ? connectedPlatforms.length > 0
        ? connectedPlatforms
        : (["facebook", "instagram", "tiktok", "youtube"] as string[])
      : [platformFilter]

  // Only show lines that have data
  const linesWithData = activeLines.filter((p) =>
    (data?.trends ?? []).some((t) => (t as any)[p] > 0)
  )
  const chartLines = linesWithData.length > 0 ? linesWithData : activeLines

  return (
    <div className="p-6 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Track performance across your connected accounts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isLoading || isSyncing}
          >
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isSyncing || isLoading ? "animate-spin" : ""}`} />
            {isSyncing ? "Syncing…" : "Sync & Refresh"}
          </Button>

          {/* Platform Filter */}
          <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
            <button
              onClick={() => setPlatformFilter("all")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                platformFilter === "all"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All
            </button>
            {connectedPlatforms.map((p) => (
              <button
                key={p}
                onClick={() => setPlatformFilter(p)}
                className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                  platformFilter === p
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <PlatformIcon platform={p} size={14} />
                <span className="capitalize">{p}</span>
              </button>
            ))}
          </div>

          {/* Time Range Filter */}
          <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
            {(["7d", "30d", "90d"] as const).map((r) => (
              <button
                key={r}
                onClick={() => setTimeRange(r)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  timeRange === r
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {r === "7d" ? "7D" : r === "30d" ? "30D" : "90D"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {syncMessage && (
        <div className="rounded-lg border border-green-500/50 bg-green-500/10 p-4 text-sm text-green-700 dark:text-green-400">
          {syncMessage}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Key Metrics */}
      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
        {isLoading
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
                  <div className="text-xl font-bold">{formatCompactNumber(metric.value)}</div>
                  {metric.change !== 0 && (
                    <div className="flex items-center gap-1 mt-1">
                      {metric.change >= 0 ? (
                        <TrendingUp className="h-3 w-3 text-green-500" />
                      ) : (
                        <TrendingDown className="h-3 w-3 text-destructive" />
                      )}
                      <span
                        className={`text-xs ${
                          metric.change >= 0 ? "text-green-500" : "text-destructive"
                        }`}
                      >
                        {metric.change >= 0 ? "+" : ""}
                        {formatPercentage(metric.change)}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
      </div>

      {/* Engagement Chart + Platform Stats */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* shadcn ChartContainer wrapping recharts LineChart */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Engagement Over Time</CardTitle>
            <CardDescription className="text-xs">
              Daily engagement (likes + comments + shares) · last {rangeLabel}
              {platformFilter !== "all" && (
                <span className="ml-1 capitalize">· {platformFilter} only</span>
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="h-[280px] flex items-center justify-center">
                <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
              </div>
            ) : (data?.trends ?? []).length === 0 ? (
              <div className="h-[280px] flex flex-col items-center justify-center text-center gap-2">
                <BarChart2 className="h-10 w-10 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">No engagement data for this period</p>
                <p className="text-xs text-muted-foreground">
                  Post stats are synced by the cron job after publishing
                </p>
              </div>
            ) : (
              <ChartContainer config={chartConfig} className="h-[280px] w-full">
                <LineChart data={data?.trends ?? []} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    className="fill-muted-foreground"
                  />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => formatCompactNumber(v)}
                    className="fill-muted-foreground"
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  {chartLines.map((platform) => (
                    <Line
                      key={platform}
                      type="monotone"
                      dataKey={platform}
                      stroke={chartConfig[platform]?.color ?? platformColors[platform] ?? "#888"}
                      strokeWidth={2}
                      dot={{ r: 3, fill: chartConfig[platform]?.color ?? platformColors[platform] ?? "#888" }}
                      activeDot={{ r: 5 }}
                    />
                  ))}
                </LineChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        {/* Platform Stats */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground px-0.5">By Platform</h2>
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <div className="h-16 w-full rounded bg-muted animate-pulse" />
                </CardContent>
              </Card>
            ))
          ) : (data?.platformStats ?? []).length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center text-sm text-muted-foreground">
                No platform data available.
                <br />
                Connect an account to get started.
              </CardContent>
            </Card>
          ) : (
            (data?.platformStats ?? []).map((stat) => (
              <Card key={stat.platform} className="overflow-hidden">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="h-9 w-9 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: `${platformColors[stat.platform] ?? "#888"}15` }}
                    >
                      <PlatformIcon platform={stat.platform} size={24} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold capitalize">{stat.platform}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatCompactNumber(stat.followers)} followers
                      </p>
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
            ))
          )}
        </div>
      </div>

      {/* Top Posts */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Top Performing Posts</CardTitle>
          <CardDescription className="text-xs">
            Best content from the past {rangeLabel}
            {platformFilter !== "all" && (
              <span className="ml-1 capitalize">· {platformFilter} only</span>
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-24 rounded-lg border bg-muted animate-pulse" />
              ))}
            </div>
          ) : (data?.topPosts ?? []).length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center gap-2">
              <TrendingUp className="h-10 w-10 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No post data available for this period</p>
              <p className="text-xs text-muted-foreground">
                Stats are synced automatically after posts are published
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {(data?.topPosts ?? []).map((post, index) => (
                <div
                  key={post.id}
                  className="flex items-start gap-4 py-4 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center justify-center h-7 w-7 rounded-full bg-primary/10 text-primary font-bold text-xs shrink-0 mt-0.5">
                    {index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <div
                        className="h-6 w-6 rounded flex items-center justify-center"
                        style={{ backgroundColor: `${platformColors[post.platform] ?? "#888"}20` }}
                      >
                        <PlatformIcon platform={post.platform} size={16} />
                      </div>
                      <Badge
                        variant="outline"
                        className="capitalize text-xs h-5"
                        style={{ borderColor: `${platformColors[post.platform] ?? "#888"}60`, color: platformColors[post.platform] }}
                      >
                        {post.platform}
                      </Badge>
                    </div>
                    <p className="text-sm mb-3 line-clamp-2 text-muted-foreground">{post.content}</p>
                    <div className="flex flex-wrap gap-4">
                      <div className="flex items-center gap-1">
                        <Heart className="h-3.5 w-3.5 text-pink-500" />
                        <span className="text-xs font-medium">{formatCompactNumber(post.likes)}</span>
                        <span className="text-xs text-muted-foreground">likes</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <MessageSquare className="h-3.5 w-3.5 text-blue-500" />
                        <span className="text-xs font-medium">{formatCompactNumber(post.comments)}</span>
                        <span className="text-xs text-muted-foreground">comments</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Share2 className="h-3.5 w-3.5 text-green-500" />
                        <span className="text-xs font-medium">{formatCompactNumber(post.shares)}</span>
                        <span className="text-xs text-muted-foreground">shares</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Eye className="h-3.5 w-3.5 text-orange-500" />
                        <span className="text-xs font-medium">{formatCompactNumber(post.reach)}</span>
                        <span className="text-xs text-muted-foreground">reach</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
