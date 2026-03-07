"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  CalendarDays,
  LayoutList,
  Plus,
  Clock,
  Heart,
  MessageSquare,
  Share2,
  Eye,
} from "lucide-react"
import { Platform } from "@/types/social"
import type { PostRecord } from "@/app/api/posts/route"
import { formatCompactNumber } from "@/utils/formatting"
import { PlatformIcon } from "@/components/icons/platform-icons"
import Link from "next/link"

const platformColors: Record<Platform, string> = {
  facebook: "border-l-blue-500",
  instagram: "border-l-pink-500",
  tiktok: "border-l-gray-900",
  youtube: "border-l-red-600",
}

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; dot: string }> = {
  scheduled: { label: "Scheduled", variant: "secondary", dot: "bg-amber-400" },
  published: { label: "Published", variant: "default", dot: "bg-green-400" },
  failed: { label: "Failed", variant: "destructive", dot: "bg-red-400" },
  draft: { label: "Draft", variant: "outline", dot: "bg-gray-400" },
  processing: { label: "Processing", variant: "outline", dot: "bg-blue-400" },
}

export default function SchedulePage() {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [view, setView] = useState<"calendar" | "timeline">("calendar")
  const [posts, setPosts] = useState<PostRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retrying, setRetrying] = useState<string | null>(null)

  const fetchPosts = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/posts", { credentials: "include" })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setPosts(data.posts as PostRecord[])
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load posts")
    } finally {
      setLoading(false)
    }
  }, [])

  const retryPost = useCallback(async (postId: string) => {
    setRetrying(postId)
    try {
      const res = await fetch(`/api/v1/posts/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: "scheduled" }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      await fetchPosts()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to retry post")
    } finally {
      setRetrying(null)
    }
  }, [fetchPosts])

  useEffect(() => {
    fetchPosts()
  }, [fetchPosts])

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear()
    const month = date.getMonth()
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const daysInMonth = lastDay.getDate()
    const startingDayOfWeek = firstDay.getDay()
    return { daysInMonth, startingDayOfWeek, year, month }
  }

  const getPostsForDate = (date: Date) =>
    posts.filter((post) => {
      const dateStr = post.scheduledAt || post.publishedAt
      if (!dateStr) return false
      const d = new Date(dateStr)
      return (
        d.getDate() === date.getDate() &&
        d.getMonth() === date.getMonth() &&
        d.getFullYear() === date.getFullYear()
      )
    })

  const { daysInMonth, startingDayOfWeek, year, month } = getDaysInMonth(currentDate)

  const previousMonth = () =>
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1))
  const nextMonth = () =>
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1))
  const goToday = () => setCurrentDate(new Date())

  const formatTime = (dateStr: string) =>
    new Date(dateStr).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  const formatDateTime = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })

  const renderCalendarView = () => {
    const days = []
    const today = new Date()

    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(<div key={`empty-${i}`} className="min-h-[110px] bg-muted/10 rounded-lg" />)
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day)
      const dayPosts = getPostsForDate(date)
      const isToday =
        date.getDate() === today.getDate() &&
        date.getMonth() === today.getMonth() &&
        date.getFullYear() === today.getFullYear()

      days.push(
        <div
          key={day}
          className={`min-h-[110px] rounded-lg border p-2 transition-colors ${
            isToday
              ? "border-primary bg-primary/5"
              : "border-border bg-card hover:bg-accent/20"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span
              className={`text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full ${
                isToday ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {day}
            </span>
            {dayPosts.length > 0 && (
              <Badge variant="secondary" className="h-4 text-[10px] px-1.5">
                {dayPosts.length}
              </Badge>
            )}
          </div>
          <div className="space-y-1">
            {dayPosts.slice(0, 2).map((post) => {
              const dateStr = post.scheduledAt || post.publishedAt
              const borderClass = platformColors[post.platform] ?? "border-l-gray-400"
              const status = statusConfig[post.status] ?? statusConfig.draft
              return (
                <div
                  key={post.id}
                  className={`text-[11px] p-1.5 rounded border-l-2 bg-muted/50 ${borderClass}`}
                >
                  <div className="flex items-center gap-1 mb-0.5">
                    <span className={`inline-block h-1.5 w-1.5 rounded-full shrink-0 ${status.dot}`} />
                    <span className="truncate text-muted-foreground">{post.content}</span>
                  </div>
                  {dateStr && (
                    <p className="text-muted-foreground/70">{formatTime(dateStr)}</p>
                  )}
                </div>
              )
            })}
            {dayPosts.length > 2 && (
              <p className="text-[10px] text-muted-foreground px-1">+{dayPosts.length - 2} more</p>
            )}
          </div>
        </div>
      )
    }
    return days
  }

  const renderTimelineView = () => {
    if (posts.length === 0) {
      return (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
              <CalendarDays className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium mb-1">No posts yet</p>
            <p className="text-xs text-muted-foreground mb-4 text-center">
              Create your first post to get started
            </p>
            <Link href="/dashboard/composer">
              <Button size="sm" variant="outline">
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Create Post
              </Button>
            </Link>
          </CardContent>
        </Card>
      )
    }

    const sorted = [...posts].sort((a, b) => {
      const aDate = a.scheduledAt || a.publishedAt || a.createdAt
      const bDate = b.scheduledAt || b.publishedAt || b.createdAt
      return new Date(aDate).getTime() - new Date(bDate).getTime()
    })

    return (
      <div className="space-y-3">
        {sorted.map((post) => {
          const dateStr = post.scheduledAt || post.publishedAt
          const status = statusConfig[post.status] ?? statusConfig.draft
          const borderClass = platformColors[post.platform] ?? "border-l-gray-400"
          return (
            <div
              key={post.id}
              className={`flex items-start gap-4 p-4 rounded-xl border border-l-4 bg-card hover:bg-accent/20 transition-colors ${borderClass}`}
            >
              <PlatformIcon platform={post.platform} size={36} className="shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className={`inline-block h-2 w-2 rounded-full shrink-0 ${status.dot}`} />
                    <Badge variant={status.variant} className="h-5 text-xs">
                      {status.label}
                    </Badge>
                  </div>
                  <span className="text-xs text-muted-foreground capitalize">{post.platform}</span>
                </div>
                <p className="text-sm mb-2 line-clamp-2">{post.content}</p>
                {post.tags && post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-2">
                    {post.tags.slice(0, 5).map((tag) => (
                      <Badge key={tag} variant="outline" className="text-[10px] h-4 px-1.5">
                        {tag}
                      </Badge>
                    ))}
                    {post.tags.length > 5 && (
                      <span className="text-xs text-muted-foreground">+{post.tags.length - 5} more</span>
                    )}
                  </div>
                )}
                {dateStr && (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    <span>{formatDateTime(dateStr)}</span>
                    <span>·</span>
                    <span>{formatTime(dateStr)}</span>
                  </div>
                )}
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
                {post.status === "failed" && (
                  <div className="mt-2 flex items-center gap-3">
                    {post.errorMessage && (
                      <p className="text-xs text-destructive truncate max-w-xs" title={post.errorMessage}>
                        {post.errorMessage}
                      </p>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 text-xs px-2.5 gap-1"
                      disabled={retrying === post.id}
                      onClick={() => retryPost(post.id)}
                    >
                      <RefreshCw className={`h-3 w-3 ${retrying === post.id ? "animate-spin" : ""}`} />
                      Retry
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  const monthLabel = new Date(year, month).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  })

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Schedule</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            View and manage your scheduled and published posts
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={fetchPosts}
            disabled={loading}
            title="Refresh"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>

          <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
            <button
              onClick={() => setView("calendar")}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                view === "calendar"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Calendar
            </button>
            <button
              onClick={() => setView("timeline")}
              className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                view === "timeline"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              Timeline
            </button>
          </div>

          <Link href="/dashboard/composer">
            <Button size="sm" className="h-8 gap-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" />
              New Post
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {view === "calendar" ? (
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{monthLabel}</CardTitle>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" className="h-7 w-7" onClick={previousMonth}>
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                <Button variant="outline" size="sm" className="h-7 text-xs px-2.5" onClick={goToday}>
                  Today
                </Button>
                <Button variant="outline" size="icon" className="h-7 w-7" onClick={nextMonth}>
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="grid grid-cols-7 gap-1 mb-1">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div key={day} className="py-2 text-center text-xs font-semibold text-muted-foreground">
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {!loading && renderCalendarView()}
              {loading &&
                Array.from({ length: 35 }).map((_, i) => (
                  <div
                    key={i}
                    className="min-h-[110px] rounded-lg border bg-muted/20 animate-pulse"
                  />
                ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-24 rounded-xl border bg-muted/20 animate-pulse" />
              ))}
            </div>
          ) : (
            renderTimelineView()
          )}
        </div>
      )}
    </div>
  )
}
