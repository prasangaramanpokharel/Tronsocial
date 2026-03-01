"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { TrendingUp, Users, MessageSquare, Calendar } from "lucide-react"
import { formatCompactNumber } from "@/utils/formatting"

const stats = [
  {
    name: "Total Followers",
    value: 10350,
    change: "+12.5%",
    trend: "up",
    icon: Users,
  },
  {
    name: "Engagement Rate",
    value: "3.8%",
    change: "+0.5%",
    trend: "up",
    icon: TrendingUp,
  },
  {
    name: "Pending Messages",
    value: 24,
    change: "+8",
    trend: "up",
    icon: MessageSquare,
  },
  {
    name: "Scheduled Posts",
    value: 12,
    change: "3 today",
    trend: "neutral",
    icon: Calendar,
  },
]

const recentPosts = [
  {
    id: "1",
    platform: "instagram" as const,
    content: "Check out our new product launch! 🚀",
    scheduledAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
    status: "scheduled" as const,
  },
  {
    id: "2",
    platform: "facebook" as const,
    content: "Join us for our webinar on social media marketing",
    scheduledAt: new Date(Date.now() + 5 * 60 * 60 * 1000),
    status: "scheduled" as const,
  },
  {
    id: "3",
    platform: "tiktok" as const,
    content: "Behind the scenes of our creative process",
    scheduledAt: new Date(Date.now() - 1 * 60 * 60 * 1000),
    status: "published" as const,
  },
]

const platformColors = {
  facebook: "bg-blue-500",
  instagram: "bg-pink-500",
  tiktok: "bg-black dark:bg-white",
  youtube: "bg-red-600",
}

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          Welcome back! Here&apos;s what&apos;s happening with your social accounts.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.name}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">
                {stat.name}
              </CardTitle>
              <stat.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {typeof stat.value === "number" ? formatCompactNumber(stat.value) : stat.value}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {stat.change} from last week
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Posts */}
      <Card>
        <CardHeader>
          <CardTitle>Recent & Scheduled Posts</CardTitle>
          <CardDescription>
            Your latest posts and upcoming scheduled content
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {recentPosts.map((post) => (
              <div
                key={post.id}
                className="flex items-start gap-4 rounded-lg border p-4"
              >
                <div className={`h-10 w-10 rounded-lg ${platformColors[post.platform]} flex items-center justify-center`}>
                  <span className="text-white text-xs font-bold uppercase">
                    {post.platform.slice(0, 2)}
                  </span>
                </div>
                
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant={post.status === "published" ? "default" : "secondary"}>
                      {post.status}
                    </Badge>
                    <span className="text-xs text-muted-foreground capitalize">
                      {post.platform}
                    </span>
                  </div>
                  <p className="text-sm">{post.content}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {post.status === "scheduled" 
                      ? `Scheduled for ${post.scheduledAt.toLocaleString()}`
                      : `Published ${post.scheduledAt.toLocaleString()}`
                    }
                  </p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Connected Accounts */}
      <Card>
        <CardHeader>
          <CardTitle>Connected Accounts</CardTitle>
          <CardDescription>
            Manage your connected social media accounts
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {["facebook", "instagram", "tiktok", "youtube"].map((platform) => (
              <div
                key={platform}
                className="flex items-center gap-3 rounded-lg border p-4"
              >
                <div className={`h-12 w-12 rounded-lg ${platformColors[platform as keyof typeof platformColors]} flex items-center justify-center`}>
                  <span className="text-white text-sm font-bold uppercase">
                    {platform.slice(0, 2)}
                  </span>
                </div>
                <div className="flex-1">
                  <p className="font-medium capitalize">{platform}</p>
                  <p className="text-xs text-muted-foreground">Connected</p>
                </div>
                <Badge variant="outline" className="bg-green-500/10 text-green-600">
                  Active
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
