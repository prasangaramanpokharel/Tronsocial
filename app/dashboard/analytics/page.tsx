"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { TrendingUp, TrendingDown, Users, Heart, MessageSquare, Share2, BarChart3 } from "lucide-react"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts"
import { formatCompactNumber, formatPercentage } from "@/utils/formatting"
import { PlatformIcon } from "@/components/icons/platform-icons"

interface AnalyticsMetrics {
  likes: number
  comments: number
  shares: number
  reach: number
  impressions: number
  followers: number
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
  whatsapp: number
}

interface AnalyticsData {
  metrics: AnalyticsMetrics
  platformStats: PlatformStat[]
  topPosts: TopPost[]
  trends: TrendPoint[]
}

export default function AnalyticsPage() {
  const [timeRange, setTimeRange] = useState<"7d" | "30d" | "90d">("7d")
  const [platformFilter, setPlatformFilter] = useState<"all" | "facebook" | "instagram" | "tiktok">("all")
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async (range: string, platform: string) => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ range })
      if (platform !== "all") params.set("platform", platform)
      
      const res = await fetch(`/api/v1/analytics?${params}`)
      if (res.ok) {
        setData(await res.json())
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData(timeRange, platformFilter)
  }, [timeRange, platformFilter, fetchData])

  const metrics = data?.metrics
  const platformStats = data?.platformStats ?? []
  const topPosts = data?.topPosts ?? []
  const trends = data?.trends ?? []

  const metricCards = [
    { name: "Likes", value: metrics?.likes ?? 0, change: metrics?.likesChange ?? 0, icon: Heart, color: "text-muted-foreground" },
    { name: "Comments", value: metrics?.comments ?? 0, change: metrics?.commentsChange ?? 0, icon: MessageSquare, color: "text-muted-foreground" },
    { name: "Shares", value: metrics?.shares ?? 0, change: metrics?.sharesChange ?? 0, icon: Share2, color: "text-muted-foreground" },
    { name: "Followers", value: metrics?.followers ?? 0, change: metrics?.followersChange ?? 0, icon: Users, color: "text-muted-foreground" },
  ]

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Analytics</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Track your performance across all platforms
          </p>
        </div>

        <div className="flex gap-2">
          {(["7d", "30d", "90d"] as const).map((r) => (
            <Button
              key={r}
              variant={timeRange === r ? "default" : "outline"}
              size="sm"
              onClick={() => setTimeRange(r)}
            >
              {r === "7d" ? "7 Days" : r === "30d" ? "30 Days" : "90 Days"}
            </Button>
          ))}
        </div>

        <div className="flex gap-2">
          <Button
            variant={platformFilter === "all" ? "default" : "outline"}
            size="sm"
            onClick={() => setPlatformFilter("all")}
          >
            <BarChart3 className="mr-2 h-4 w-4" />
            All Platforms
          </Button>
          <Button
            variant={platformFilter === "facebook" ? "default" : "outline"}
            size="sm"
            onClick={() => setPlatformFilter("facebook")}
          >
            <PlatformIcon platform="facebook" size={16} className="mr-2" />
            Facebook
          </Button>
          <Button
            variant={platformFilter === "instagram" ? "default" : "outline"}
            size="sm"
            onClick={() => setPlatformFilter("instagram")}
          >
            <PlatformIcon platform="instagram" size={16} className="mr-2" />
            Instagram
          </Button>
          <Button
            variant={platformFilter === "tiktok" ? "default" : "outline"}
            size="sm"
            onClick={() => setPlatformFilter("tiktok")}
          >
            <PlatformIcon platform="tiktok" size={16} className="mr-2" />
            TikTok
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {metricCards.map((metric) => (
          <Card key={metric.name}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">{metric.name}</CardTitle>
              <metric.icon className={`h-4 w-4 ${metric.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {loading ? "—" : formatCompactNumber(metric.value)}
              </div>
              <div className="flex items-center gap-1 mt-1">
                {metric.change >= 0 ? (
                  <TrendingUp className="h-3 w-3 text-primary" />
                ) : (
                  <TrendingDown className="h-3 w-3 text-destructive" />
                )}
                <span className={`text-xs ${metric.change >= 0 ? "text-primary" : "text-destructive"}`}>
                  {metric.change >= 0 ? "+" : ""}{formatPercentage(metric.change)}
                </span>
                <span className="text-xs text-muted-foreground ml-1">vs last period</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Engagement Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Engagement Over Time</CardTitle>
          <CardDescription>Daily engagement across all platforms</CardDescription>
        </CardHeader>
        <CardContent>
          {trends.length === 0 ? (
            <div className="flex items-center justify-center h-[300px] text-muted-foreground text-sm">
              No engagement data for this period yet
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="date" className="text-xs" stroke="currentColor" />
                <YAxis className="text-xs" stroke="currentColor" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                  }}
                />
                <Legend />
                <Line type="monotone" dataKey="facebook" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                <Line type="monotone" dataKey="instagram" stroke="hsl(var(--secondary-foreground))" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                <Line type="monotone" dataKey="tiktok" stroke="hsl(var(--muted-foreground))" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                <Line type="monotone" dataKey="whatsapp" stroke="hsl(var(--accent-foreground))" strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Platform Stats */}
      {platformStats.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {platformStats.map((stat) => (
            <Card key={stat.platform}>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <PlatformIcon platform={stat.platform} size={40} className="rounded-xl" />
                  <div>
                    <CardTitle className="text-base capitalize">{stat.platform}</CardTitle>
                    <CardDescription className="text-xs">Platform metrics</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-2">
                <div>
                  <p className="text-xs text-muted-foreground">Followers</p>
                  <p className="text-xl font-bold">{formatCompactNumber(stat.followers)}</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Engagement</p>
                    <p className="text-sm font-semibold">{formatPercentage(stat.engagement)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Reach</p>
                    <p className="text-sm font-semibold">{formatCompactNumber(stat.reach)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Top Posts */}
      <Card>
        <CardHeader>
          <CardTitle>Top Performing Posts</CardTitle>
          <CardDescription>
            Your best content from the past {timeRange === "7d" ? "7 days" : timeRange === "30d" ? "30 days" : "90 days"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {topPosts.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
              No post stats available for this period yet
            </div>
          ) : (
            <div className="space-y-4">
              {topPosts.map((post, index) => (
                <div key={post.id} className="flex items-start gap-4 p-4 rounded-lg border">
                  <div className="flex items-center justify-center h-7 w-7 rounded-full bg-primary text-primary-foreground font-bold text-xs shrink-0">
                    {index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="outline" className="capitalize text-xs">{post.platform}</Badge>
                    </div>
                    <p className="text-sm mb-3 line-clamp-2">{post.content}</p>
                    <div className="grid grid-cols-4 gap-3">
                      <div>
                        <p className="text-xs text-muted-foreground">Likes</p>
                        <p className="text-sm font-semibold">{formatCompactNumber(post.likes)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Comments</p>
                        <p className="text-sm font-semibold">{formatCompactNumber(post.comments)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Shares</p>
                        <p className="text-sm font-semibold">{formatCompactNumber(post.shares)}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Reach</p>
                        <p className="text-sm font-semibold">{formatCompactNumber(post.reach)}</p>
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
