"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { TrendingUp, Users, MessageSquare, Calendar, Heart, Share2, Eye } from "lucide-react"
import { formatCompactNumber } from "@/utils/formatting"
import { useAccounts } from "@/contexts/AccountsContext"
import { PlatformIcon } from "@/components/icons/platform-icons"
import type { Platform, PostStatus } from "@/types/social"
import type { PostRecord } from "@/app/api/posts/route"

interface DashboardData {
  posts: PostRecord[]
  isLoading: boolean
  error: string | null
}

function usePostsData(): DashboardData {
  const [posts, setPosts] = useState<PostRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch("/api/posts", { credentials: "include" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`)
        const json = await res.json()
        setPosts(json.posts ?? [])
      })
      .catch((err) => setError(err.message ?? "Failed to load posts"))
      .finally(() => setIsLoading(false))
  }, [])

  return { posts, isLoading, error }
}

export default function DashboardPage() {
  const { accounts, isLoading: accountsLoading } = useAccounts()
  const { posts, isLoading: postsLoading, error } = usePostsData()

  const isLoading = accountsLoading || postsLoading

  // Compute stats from real data
  const totalFollowers = accounts.reduce((sum, acc) => sum + (acc.followersCount ?? 0), 0)
  const scheduledPosts = posts.filter((p) => p.status === "scheduled")
  const publishedPosts = posts.filter((p) => p.status === "published")

  const stats = [
    {
      name: "Total Followers",
      value: totalFollowers,
      change: `${accounts.length} account${accounts.length !== 1 ? "s" : ""} connected`,
      trend: "neutral" as const,
      icon: Users,
    },
    {
      name: "Scheduled Posts",
      value: scheduledPosts.length,
      change: `${publishedPosts.length} published total`,
      trend: "neutral" as const,
      icon: Calendar,
    },
    {
      name: "Total Posts",
      value: posts.length,
      change: `${publishedPosts.length} published`,
      trend: "neutral" as const,
      icon: TrendingUp,
    },
    {
      name: "Connected Accounts",
      value: accounts.length,
      change: accounts.length > 0 ? "All active" : "None connected",
      trend: "neutral" as const,
      icon: MessageSquare,
    },
  ]

  // Show most recent 5 posts
  const recentPosts = posts.slice(0, 5)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground mt-1">
          Welcome back! Here&apos;s what&apos;s happening with your social accounts.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.name}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">{stat.name}</CardTitle>
              <stat.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <>
                  <div className="h-8 w-16 rounded bg-muted animate-pulse mb-1" />
                  <div className="h-3 w-24 rounded bg-muted animate-pulse" />
                </>
              ) : (
                <>
                  <div className="text-2xl font-bold">
                    {typeof stat.value === "number" ? formatCompactNumber(stat.value) : stat.value}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{stat.change}</p>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Posts */}
      <Card>
        <CardHeader>
          <CardTitle>Recent &amp; Scheduled Posts</CardTitle>
          <CardDescription>Your latest posts and upcoming scheduled content</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-16 rounded-lg border bg-muted animate-pulse" />
              ))}
            </div>
          ) : recentPosts.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No posts yet. Head to the{" "}
              <a href="/dashboard/composer" className="underline underline-offset-2">
                Composer
              </a>{" "}
              to create your first post.
            </p>
          ) : (
            <div className="space-y-4">
              {recentPosts.map((post) => {
                const dateStr = post.scheduledAt ?? post.publishedAt ?? post.createdAt
                return (
                  <div key={post.id} className="flex items-start gap-4 rounded-lg border p-4">
                    <PlatformIcon platform={post.platform} size={40} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant={post.status === "published" ? "default" : "secondary"}>
                          {post.status}
                        </Badge>
                        <span className="text-xs text-muted-foreground capitalize">
                          {post.platform}
                        </span>
                      </div>
                      <p className="text-sm line-clamp-2">{post.content}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {post.status === "scheduled"
                          ? `Scheduled for ${new Date(dateStr).toLocaleString()}`
                          : `Published ${new Date(dateStr).toLocaleString()}`}
                      </p>
                      {post.status === "published" && post.stats && (
                        <div className="flex items-center gap-3 mt-2">
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Heart className="h-3 w-3 text-pink-500" />
                            {formatCompactNumber(post.stats.likes)}
                          </span>
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <MessageSquare className="h-3 w-3 text-blue-500" />
                            {formatCompactNumber(post.stats.comments)}
                          </span>
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Share2 className="h-3 w-3 text-green-500" />
                            {formatCompactNumber(post.stats.shares)}
                          </span>
                          {post.stats.reach > 0 && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Eye className="h-3 w-3 text-orange-500" />
                              {formatCompactNumber(post.stats.reach)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Connected Accounts */}
      <Card>
        <CardHeader>
          <CardTitle>Connected Accounts</CardTitle>
          <CardDescription>Your active social media accounts</CardDescription>
        </CardHeader>
        <CardContent>
          {accountsLoading ? (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-20 rounded-lg border bg-muted animate-pulse" />
              ))}
            </div>
          ) : accounts.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No accounts connected.{" "}
              <a href="/dashboard/accounts" className="underline underline-offset-2">
                Connect an account
              </a>{" "}
              to get started.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {accounts.map((account) => (
                <div key={account.id} className="flex items-center gap-3 rounded-lg border p-4">
                  <PlatformIcon platform={account.platform} size={48} />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{account.displayName}</p>
                    <p className="text-xs text-muted-foreground truncate">{account.username}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatCompactNumber(account.followersCount ?? 0)} followers
                    </p>
                  </div>
                  <Badge variant="outline" className="bg-green-500/10 text-green-600 shrink-0">
                    Active
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
