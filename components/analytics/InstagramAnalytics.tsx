"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  TrendingUp, TrendingDown, Users, Heart, MessageSquare, Eye, 
  MapPin, ShoppingBag, Instagram, Clock, BarChart3, 
  UserPlus, Target, Bookmark, RefreshCw
} from "lucide-react"
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell,
  ResponsiveContainer
} from "recharts"
import {
  ChartContainer, ChartTooltip, ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"

interface InstagramInsights {
  // Account metrics
  followers: number
  following: number
  posts: number
  profileViews: number
  reach: number
  impressions: number
  
  // Engagement metrics
  likes: number
  comments: number
  shares: number
  saves: number
  
  // Growth metrics
  followersGrowth: number
  engagementRate: number
  
  // Content performance
  topPosts: {
    id: string
    caption: string
    mediaUrl: string
    likes: number
    comments: number
    reach: number
    impressions: number
    publishedAt: string
  }[]
  
  // Time-based insights
  bestPostingTimes: {
    hour: number
    engagement: number
  }[]
  
  // Audience insights
  audienceGender: { male: number; female: number }
  audienceAgeRanges: { range: string; percentage: number }[]
  topLocations: { city: string; percentage: number }[]
  
  // Story insights (if available)
  storyReach?: number
  storyImpressions?: number
  storyReplies?: number
  
  // Reels insights (if available)
  reelsPlays?: number
  reelsReach?: number
  reelsLikes?: number
  reelsComments?: number
  reelsShares?: number
}

interface InstagramAnalyticsProps {
  accountId: string
  dateRange: "7d" | "30d" | "90d"
}

const chartConfig = {
  reach: { label: "Reach", color: "#E1306C" },
  impressions: { label: "Impressions", color: "#405DE6" },
  engagement: { label: "Engagement", color: "#5851DB" },
  followers: { label: "Followers", color: "#833AB4" }
} satisfies ChartConfig

export function InstagramAnalytics({ accountId, dateRange }: InstagramAnalyticsProps) {
  const [insights, setInsights] = useState<InstagramInsights | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchInstagramInsights = async () => {
      setLoading(true)
      setError(null)
      
      try {
        const response = await fetch(`/api/v1/analytics/instagram?accountId=${accountId}&period=${dateRange}`, {
          credentials: "include"
        })
        
        if (!response.ok) {
          throw new Error("Failed to fetch Instagram insights")
        }
        
        const data = await response.json()
        setInsights(data.insights)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load analytics")
      } finally {
        setLoading(false)
      }
    }

    fetchInstagramInsights()
  }, [accountId, dateRange])

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <div className="h-4 bg-muted rounded animate-pulse" />
              </CardHeader>
              <CardContent>
                <div className="h-8 bg-muted rounded animate-pulse mb-2" />
                <div className="h-3 bg-muted rounded animate-pulse w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Card>
          <CardContent className="pt-6">
            <div className="h-64 bg-muted rounded animate-pulse" />
          </CardContent>
        </Card>
      </div>
    )
  }

  if (error) {
    return (
      <Card>
        <CardContent className="pt-6 text-center">
          <Instagram className="h-8 w-8 mx-auto text-muted-foreground mb-4" />
          <p className="text-sm text-muted-foreground mb-4">{error}</p>
          <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Retry
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (!insights) {
    return (
      <Card>
        <CardContent className="pt-6 text-center">
          <Instagram className="h-8 w-8 mx-auto text-muted-foreground mb-4" />
          <p className="text-sm text-muted-foreground">No Instagram data available</p>
        </CardContent>
      </Card>
    )
  }

  const engagementTrendData = insights.topPosts.slice(0, 7).map((post, index) => ({
    name: `Post ${index + 1}`,
    reach: post.reach,
    impressions: post.impressions,
    engagement: post.likes + post.comments
  }))

  const bestTimesData = insights.bestPostingTimes.map(time => ({
    hour: `${time.hour}:00`,
    engagement: time.engagement
  }))

  const audienceData = [
    { name: "Male", value: insights.audienceGender.male, color: "#405DE6" },
    { name: "Female", value: insights.audienceGender.female, color: "#E1306C" }
  ]

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Followers</CardTitle>
            <Users className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{insights.followers.toLocaleString()}</div>
            <div className="flex items-center text-xs text-muted-foreground">
              {insights.followersGrowth > 0 ? (
                <>
                  <TrendingUp className="h-3 w-3 mr-1 text-green-500" />
                  <span className="text-green-500">+{insights.followersGrowth.toLocaleString()}</span>
                </>
              ) : insights.followersGrowth < 0 ? (
                <>
                  <TrendingDown className="h-3 w-3 mr-1 text-red-500" />
                  <span className="text-red-500">{insights.followersGrowth.toLocaleString()}</span>
                </>
              ) : (
                <span>No change</span>
              )}
              <span className="ml-1">this period</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Engagement Rate</CardTitle>
            <Heart className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{insights.engagementRate.toFixed(1)}%</div>
            <Progress value={insights.engagementRate} className="mt-2" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Reach</CardTitle>
            <Eye className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{insights.reach.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {((insights.reach / insights.impressions) * 100).toFixed(1)}% of impressions
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Profile Views</CardTitle>
            <Target className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{insights.profileViews.toLocaleString()}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {((insights.profileViews / insights.reach) * 100).toFixed(1)}% of reach
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Analytics */}
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="grid grid-cols-4 w-full">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="content">Content</TabsTrigger>
          <TabsTrigger value="audience">Audience</TabsTrigger>
          <TabsTrigger value="insights">Insights</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Engagement Trend Chart */}
            <Card className="md:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Engagement Trends</CardTitle>
                <CardDescription>Performance of your recent posts</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer config={chartConfig}>
                  <LineChart data={engagementTrendData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Line type="monotone" dataKey="reach" stroke="#E1306C" strokeWidth={2} />
                    <Line type="monotone" dataKey="impressions" stroke="#405DE6" strokeWidth={2} />
                    <Line type="monotone" dataKey="engagement" stroke="#5851DB" strokeWidth={2} />
                  </LineChart>
                </ChartContainer>
              </CardContent>
            </Card>

            {/* Best Posting Times */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Best Posting Times</CardTitle>
                <CardDescription>When your audience is most active</CardDescription>
              </CardHeader>
              <CardContent>
                <ChartContainer config={chartConfig}>
                  <BarChart data={bestTimesData.slice(0, 6)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="hour" />
                    <YAxis />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar dataKey="engagement" fill="#E1306C" />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>

            {/* Audience Gender Split */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Audience Gender</CardTitle>
                <CardDescription>Gender distribution of your followers</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={audienceData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={60}
                        label={({ name, value }) => `${name}: ${value}%`}
                      >
                        {audienceData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <ChartTooltip content={<ChartTooltipContent />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="content">
          <div className="grid gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Top Performing Posts</CardTitle>
                <CardDescription>Your most successful content</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {insights.topPosts.slice(0, 5).map((post) => (
                     <div key={post.id} className="flex gap-4 p-4 border rounded-lg">
                       {post.mediaUrl && (
                         <Image
                           src={post.mediaUrl}
                           alt="Post media"
                           width={64}
                           height={64}
                           unoptimized
                           className="w-16 h-16 object-cover rounded-lg"
                         />
                       )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium line-clamp-2">
                          {post.caption.slice(0, 100)}...
                        </p>
                        <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Heart className="h-3 w-3" />
                            {post.likes.toLocaleString()}
                          </div>
                          <div className="flex items-center gap-1">
                            <MessageSquare className="h-3 w-3" />
                            {post.comments.toLocaleString()}
                          </div>
                          <div className="flex items-center gap-1">
                            <Eye className="h-3 w-3" />
                            {post.reach.toLocaleString()}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="audience">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Age Demographics */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Age Demographics</CardTitle>
                <CardDescription>Age distribution of your audience</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {insights.audienceAgeRanges.map((range) => (
                    <div key={range.range} className="flex items-center gap-3">
                      <div className="w-16 text-sm font-medium">{range.range}</div>
                      <div className="flex-1">
                        <Progress value={range.percentage} className="h-2" />
                      </div>
                      <div className="w-12 text-sm text-muted-foreground text-right">
                        {range.percentage.toFixed(1)}%
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Top Locations */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Top Locations</CardTitle>
                <CardDescription>Where your followers are located</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {insights.topLocations.slice(0, 6).map((location) => (
                    <div key={location.city} className="flex items-center gap-3">
                      <MapPin className="h-4 w-4 text-muted-foreground" />
                      <div className="flex-1 text-sm">{location.city}</div>
                      <Badge variant="secondary" className="text-xs">
                        {location.percentage.toFixed(1)}%
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="insights">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Engagement Breakdown */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Engagement Breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Heart className="h-4 w-4 text-red-500" />
                      <span className="text-sm">Likes</span>
                    </div>
                    <span className="font-medium">{insights.likes.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-blue-500" />
                      <span className="text-sm">Comments</span>
                    </div>
                    <span className="font-medium">{insights.comments.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bookmark className="h-4 w-4 text-purple-500" />
                      <span className="text-sm">Saves</span>
                    </div>
                    <span className="font-medium">{insights.saves.toLocaleString()}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Reels Performance (if available) */}
            {insights.reelsPlays && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Reels Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Plays</span>
                      <span className="font-medium">{insights.reelsPlays.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Reach</span>
                      <span className="font-medium">{insights.reelsReach?.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Engagement</span>
                      <span className="font-medium">
                        {((insights.reelsLikes || 0) + (insights.reelsComments || 0)).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Stories Performance (if available) */}
            {insights.storyReach && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Stories Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Reach</span>
                      <span className="font-medium">{insights.storyReach.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Impressions</span>
                      <span className="font-medium">{insights.storyImpressions?.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Replies</span>
                      <span className="font-medium">{insights.storyReplies?.toLocaleString()}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}