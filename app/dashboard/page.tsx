"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import {
  Users,
  Calendar,
  CheckCircle2,
  Circle,
  TrendingUp,
  PenSquare,
  BarChart3,
  MessageSquare,
  Link2,
} from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"
import { useAccounts } from "@/contexts/AccountsContext"
import { PlatformIcon } from "@/components/icons/platform-icons"
import { formatCompactNumber, formatRelativeTime } from "@/utils/formatting"

interface Post {
  id: string
  platform: string
  content: string
  scheduledAt: string | null
  status: string
  createdAt: string
}

interface DashboardStats {
  totalFollowers: number
  scheduledPosts: number
  publishedPosts: number
  connectedAccounts: number
}

const ONBOARDING_KEYS = [
  { key: "connect_account", label: "Connect a social account", icon: Link2, href: "/dashboard/accounts" },
  { key: "create_post", label: "Create & schedule a post", icon: PenSquare, href: "/dashboard/composer" },
  { key: "view_analytics", label: "View your analytics", icon: BarChart3, href: "/dashboard/analytics" },
  { key: "check_calendar", label: "Check your content calendar", icon: Calendar, href: "/dashboard/schedule" },
  { key: "use_inbox", label: "Check your engagement inbox", icon: MessageSquare, href: "/dashboard/inbox" },
]


export default function DashboardPage() {
  const { user } = useAuth()
  const { accounts } = useAccounts()
  const [posts, setPosts] = useState<Post[]>([])
  const [stats, setStats] = useState<DashboardStats>({
    totalFollowers: 0,
    scheduledPosts: 0,
    publishedPosts: 0,
    connectedAccounts: 0,
  })
  const [completed, setCompleted] = useState<Record<string, boolean>>({})

  useEffect(() => {
    const stored = localStorage.getItem("onboarding_completed")
    if (stored) {
      try { setCompleted(JSON.parse(stored)) } catch { /* ignore */ }
    }
  }, [])

  useEffect(() => {
    async function loadPosts() {
      const res = await fetch("/api/v1/posts?limit=5")
      if (res.ok) {
        const data = await res.json()
        setPosts(data.posts || [])
      }
    }
    loadPosts()
  }, [])

  useEffect(() => {
    const totalFollowers = accounts.reduce((sum, a) => sum + (a.followersCount || 0), 0)
    const connectedAccounts = accounts.filter((a) => a.connectionStatus === "connected").length

    async function loadCounts() {
      const [scheduledRes, publishedRes] = await Promise.all([
        fetch("/api/v1/posts?status=scheduled&limit=300"),
        fetch("/api/v1/posts?status=published&limit=300"),
      ])
      const scheduledData = scheduledRes.ok ? await scheduledRes.json() : { posts: [] }
      const publishedData = publishedRes.ok ? await publishedRes.json() : { posts: [] }
      setStats({
        totalFollowers,
        connectedAccounts,
        scheduledPosts: scheduledData.posts?.length || 0,
        publishedPosts: publishedData.posts?.length || 0,
      })
    }
    loadCounts()
  }, [accounts])

  const markDone = (key: string) => {
    const next = { ...completed, [key]: true }
    setCompleted(next)
    localStorage.setItem("onboarding_completed", JSON.stringify(next))
  }

  const doneCount = Object.values(completed).filter(Boolean).length
  const progressPct = Math.round((doneCount / ONBOARDING_KEYS.length) * 100)

  const hasAccounts = accounts.length > 0

  return (
    <div className="p-6 space-y-6">
      {/* Welcome header */}
      <div>
        <h1 className="text-2xl font-bold">Welcome, {user?.name?.split(" ")[0] ?? "there"}!</h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          Here&apos;s an overview of your social presence
        </p>
      </div>

      {/* Stats row */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Total Followers</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCompactNumber(stats.totalFollowers)}</div>
            <p className="text-xs text-muted-foreground mt-1">Across all accounts</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Connected Accounts</CardTitle>
            <Link2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.connectedAccounts}</div>
            <p className="text-xs text-muted-foreground mt-1">Active connections</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Scheduled Posts</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.scheduledPosts}</div>
            <p className="text-xs text-muted-foreground mt-1">Queued to publish</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Published Posts</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.publishedPosts}</div>
            <p className="text-xs text-muted-foreground mt-1">Total published</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Recent posts */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent Posts</CardTitle>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/dashboard/schedule">View all</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {posts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <PenSquare className="h-10 w-10 text-muted-foreground mb-3" />
                  <p className="text-sm text-muted-foreground">No posts yet.</p>
                  <Button variant="outline" size="sm" className="mt-3" asChild>
                    <Link href="/dashboard/composer">Create your first post</Link>
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {posts.map((post) => (
                    <div key={post.id} className="flex items-start gap-3 rounded-lg border p-3">
                      <PlatformIcon platform={post.platform} size={36} className="rounded-lg mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <Badge variant={post.status === "published" ? "default" : "secondary"} className="text-xs">
                            {post.status}
                          </Badge>
                          <span className="text-xs text-muted-foreground capitalize">{post.platform}</span>
                        </div>
                        <p className="text-sm line-clamp-1">{post.content}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {post.scheduledAt
                            ? `Scheduled ${formatRelativeTime(new Date(post.scheduledAt))}`
                            : formatRelativeTime(new Date(post.createdAt))}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Listening / trending — static topics */}
          <Card>
            <CardHeader>
              <CardTitle>Trending Topics</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {["#AI", "#ContentMarketing", "#SocialMedia", "#GrowthHacking", "#B2B", "#Startups", "#Marketing2026", "#VideoContent"].map((tag) => (
                  <Badge key={tag} variant="secondary" className="text-sm cursor-pointer hover:bg-accent">
                    {tag}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {/* Getting started checklist */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Getting Started</CardTitle>
                <span className="text-sm text-muted-foreground font-medium">{doneCount}/{ONBOARDING_KEYS.length} Explored</span>
              </div>
              <Progress value={progressPct} className="h-1.5 mt-2" />
            </CardHeader>
            <CardContent className="space-y-2">
              {ONBOARDING_KEYS.map(({ key, label, icon: Icon, href }) => {
                const done = !!completed[key]
                return (
                  <Link
                    key={key}
                    href={href}
                    onClick={() => markDone(key)}
                    className={`flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-accent ${done ? "opacity-60" : ""}`}
                  >
                    {done ? (
                      <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                    ) : (
                      <Circle className="h-4 w-4 text-muted-foreground shrink-0" />
                    )}
                    <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="text-sm">{label}</span>
                  </Link>
                )
              })}
            </CardContent>
          </Card>

          {/* Social performance score */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Performance Score</CardTitle>
            </CardHeader>
            <CardContent>
              {hasAccounts ? (
                <div className="flex flex-col items-center gap-3">
                  <div className="relative flex h-24 w-24 items-center justify-center rounded-full border-4 border-primary">
                    <span className="text-2xl font-bold">
                      {Math.min(100, Math.round((stats.publishedPosts * 10 + stats.connectedAccounts * 15)))}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground text-center">
                    Based on published posts and connected accounts
                  </p>
                  <Button variant="outline" size="sm" asChild className="w-full">
                    <Link href="/dashboard/analytics">View full analytics</Link>
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 py-4 text-center">
                  <Users className="h-10 w-10 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Connect a social account to see your performance score</p>
                  <Button size="sm" asChild className="w-full">
                    <Link href="/dashboard/accounts">Add a social account</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
