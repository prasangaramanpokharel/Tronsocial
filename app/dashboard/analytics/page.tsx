"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { TrendingUp, TrendingDown, Users, Heart, MessageSquare, Share2 } from "lucide-react"
import { 
  LineChart, 
  Line, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from "recharts"
import { formatCompactNumber, formatPercentage } from "@/utils/formatting"

const engagementData = [
  { date: "Feb 12", facebook: 1200, instagram: 1800, tiktok: 2400, youtube: 3100 },
  { date: "Feb 13", facebook: 1400, instagram: 2100, tiktok: 2600, youtube: 3400 },
  { date: "Feb 14", facebook: 1100, instagram: 1900, tiktok: 2200, youtube: 2900 },
  { date: "Feb 15", facebook: 1600, instagram: 2300, tiktok: 2900, youtube: 3800 },
  { date: "Feb 16", facebook: 1800, instagram: 2500, tiktok: 3100, youtube: 4200 },
  { date: "Feb 17", facebook: 1500, instagram: 2200, tiktok: 2800, youtube: 3600 },
  { date: "Feb 18", facebook: 1900, instagram: 2700, tiktok: 3300, youtube: 4500 },
]

const metricsData = [
  { name: "Likes", value: 8500, change: 12.5, icon: Heart, color: "text-pink-500" },
  { name: "Comments", value: 1360, change: 8.2, icon: MessageSquare, color: "text-blue-500" },
  { name: "Shares", value: 544, change: 15.3, icon: Share2, color: "text-green-500" },
  { name: "Followers", value: 10350, change: 5.7, icon: Users, color: "text-purple-500" },
]

const platformStats = [
  {
    platform: "Facebook",
    followers: 12500,
    engagement: 3.2,
    reach: 45000,
    color: "bg-blue-500",
  },
  {
    platform: "Instagram",
    followers: 34200,
    engagement: 4.8,
    reach: 78000,
    color: "bg-pink-500",
  },
  {
    platform: "TikTok",
    followers: 56800,
    engagement: 6.5,
    reach: 125000,
    color: "bg-black dark:bg-white",
  },
  {
    platform: "YouTube",
    followers: 89400,
    engagement: 5.1,
    reach: 210000,
    color: "bg-red-600",
  },
]

const topPosts = [
  {
    id: "1",
    platform: "youtube",
    content: "Full tutorial: Building a social media scheduler from scratch",
    likes: 5800,
    comments: 920,
    shares: 340,
    reach: 89000,
  },
  {
    id: "2",
    platform: "tiktok",
    content: "Behind the scenes of our creative process",
    likes: 3200,
    comments: 450,
    shares: 180,
    reach: 45000,
  },
  {
    id: "3",
    platform: "instagram",
    content: "Check out our latest products! Link in bio.",
    likes: 2800,
    comments: 320,
    shares: 120,
    reach: 38000,
  },
  {
    id: "4",
    platform: "facebook",
    content: "Join our webinar tomorrow at 2 PM!",
    likes: 1900,
    comments: 280,
    shares: 95,
    reach: 28000,
  },
]

export default function AnalyticsPage() {
  const [timeRange, setTimeRange] = useState<"7d" | "30d" | "90d">("7d")

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Analytics</h1>
          <p className="text-muted-foreground mt-1">
            Track your performance across all platforms
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            variant={timeRange === "7d" ? "default" : "outline"}
            size="sm"
            onClick={() => setTimeRange("7d")}
          >
            7 Days
          </Button>
          <Button
            variant={timeRange === "30d" ? "default" : "outline"}
            size="sm"
            onClick={() => setTimeRange("30d")}
          >
            30 Days
          </Button>
          <Button
            variant={timeRange === "90d" ? "default" : "outline"}
            size="sm"
            onClick={() => setTimeRange("90d")}
          >
            90 Days
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {metricsData.map((metric) => (
          <Card key={metric.name}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">
                {metric.name}
              </CardTitle>
              <metric.icon className={`h-4 w-4 ${metric.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {formatCompactNumber(metric.value)}
              </div>
              <div className="flex items-center gap-1 mt-1">
                {metric.change >= 0 ? (
                  <TrendingUp className="h-3 w-3 text-green-500" />
                ) : (
                  <TrendingDown className="h-3 w-3 text-destructive" />
                )}
                <span className={`text-xs ${metric.change >= 0 ? 'text-green-500' : 'text-destructive'}`}>
                  {metric.change >= 0 ? '+' : ''}{formatPercentage(metric.change)}
                </span>
                <span className="text-xs text-muted-foreground ml-1">
                  vs last period
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Engagement Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Engagement Over Time</CardTitle>
          <CardDescription>
            Daily engagement across all platforms
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={engagementData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis 
                dataKey="date" 
                className="text-xs"
                stroke="currentColor"
              />
              <YAxis 
                className="text-xs"
                stroke="currentColor"
              />
              <Tooltip 
                contentStyle={{
                  backgroundColor: "hsl(var(--card))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "8px",
                }}
              />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="facebook" 
                stroke="#3b82f6" 
                strokeWidth={2}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
              <Line 
                type="monotone" 
                dataKey="instagram" 
                stroke="#ec4899" 
                strokeWidth={2}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
              <Line 
                type="monotone" 
                dataKey="tiktok" 
                stroke="#000000" 
                strokeWidth={2}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
              <Line
                type="monotone"
                dataKey="youtube"
                stroke="#FF0000"
                strokeWidth={2}
                dot={{ r: 4 }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Platform Stats */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {platformStats.map((stat) => (
          <Card key={stat.platform}>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className={`h-12 w-12 rounded-xl ${stat.color} flex items-center justify-center`}>
                  <span className="text-white text-sm font-bold uppercase">
                    {stat.platform.slice(0, 2)}
                  </span>
                </div>
                <div>
                  <CardTitle className="text-lg">{stat.platform}</CardTitle>
                  <CardDescription>Platform metrics</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-sm text-muted-foreground">Followers</p>
                <p className="text-2xl font-bold">
                  {formatCompactNumber(stat.followers)}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-sm text-muted-foreground">Engagement</p>
                  <p className="text-lg font-semibold">
                    {formatPercentage(stat.engagement)}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Reach</p>
                  <p className="text-lg font-semibold">
                    {formatCompactNumber(stat.reach)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Top Posts */}
      <Card>
        <CardHeader>
          <CardTitle>Top Performing Posts</CardTitle>
          <CardDescription>
            Your best content from the past {timeRange === "7d" ? "7 days" : timeRange === "30d" ? "30 days" : "90 days"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {topPosts.map((post, index) => (
              <div key={post.id} className="flex items-start gap-4 p-4 rounded-lg border">
                <div className="flex items-center justify-center h-8 w-8 rounded-full bg-primary text-primary-foreground font-bold text-sm">
                  {index + 1}
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="outline" className="capitalize">
                      {post.platform}
                    </Badge>
                  </div>
                  <p className="text-sm mb-3">{post.content}</p>
                  
                  <div className="grid grid-cols-4 gap-4">
                    <div>
                      <p className="text-xs text-muted-foreground">Likes</p>
                      <p className="text-sm font-semibold">
                        {formatCompactNumber(post.likes)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Comments</p>
                      <p className="text-sm font-semibold">
                        {formatCompactNumber(post.comments)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Shares</p>
                      <p className="text-sm font-semibold">
                        {formatCompactNumber(post.shares)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Reach</p>
                      <p className="text-sm font-semibold">
                        {formatCompactNumber(post.reach)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
