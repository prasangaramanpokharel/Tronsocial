"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react"
import { Platform } from "@/types/social"
import type { PostRecord } from "@/app/api/posts/route"

const platformColors: Record<Platform, string> = {
  facebook: "bg-blue-500 border-blue-500 text-blue-600",
  instagram: "bg-pink-500 border-pink-500 text-pink-600",
  tiktok: "bg-black border-black text-black dark:bg-white dark:border-white",
  youtube: "bg-red-600 border-red-600 text-red-600",
}

const platformBg: Record<Platform, string> = {
  facebook: "bg-blue-500",
  instagram: "bg-pink-500",
  tiktok: "bg-black dark:bg-white",
  youtube: "bg-red-600",
}

const statusVariant: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  scheduled: "secondary",
  published: "default",
  failed: "destructive",
  draft: "outline",
  processing: "outline",
}

export default function SchedulePage() {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [view, setView] = useState<"calendar" | "timeline">("calendar")
  const [posts, setPosts] = useState<PostRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchPosts = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/posts")
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setPosts(data.posts as PostRecord[])
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load posts")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchPosts() }, [fetchPosts])

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear()
    const month = date.getMonth()
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const daysInMonth = lastDay.getDate()
    const startingDayOfWeek = firstDay.getDay()
    return { daysInMonth, startingDayOfWeek, year, month }
  }

  const getPostsForDate = (date: Date) => {
    return posts.filter(post => {
      const dateStr = post.scheduledAt || post.publishedAt
      if (!dateStr) return false
      const d = new Date(dateStr)
      return (
        d.getDate() === date.getDate() &&
        d.getMonth() === date.getMonth() &&
        d.getFullYear() === date.getFullYear()
      )
    })
  }

  const { daysInMonth, startingDayOfWeek, year, month } = getDaysInMonth(currentDate)

  const previousMonth = () =>
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1))

  const nextMonth = () =>
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1))

  const goToday = () => setCurrentDate(new Date())

  const formatTime = (dateStr: string) =>
    new Date(dateStr).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })

  const formatDateTime = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    })

  const renderCalendarView = () => {
    const days = []
    const today = new Date()

    // Empty cells before month starts
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(<div key={`empty-${i}`} className="min-h-[120px] bg-muted/20" />)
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
          className={`min-h-[120px] border p-2 ${
            isToday ? "bg-primary/5 border-primary" : "bg-card"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className={`text-sm font-medium ${isToday ? "text-primary" : ""}`}>
              {day}
            </span>
            {dayPosts.length > 0 && (
              <Badge variant="secondary" className="h-5 text-xs">
                {dayPosts.length}
              </Badge>
            )}
          </div>

          <div className="space-y-1">
            {dayPosts.slice(0, 2).map(post => {
              const dateStr = post.scheduledAt || post.publishedAt
              const colorClass = platformColors[post.platform] ?? "bg-gray-400 border-gray-400 text-gray-600"
              return (
                <div
                  key={post.id}
                  className={`text-xs p-1 rounded border-l-2 ${colorClass} bg-card`}
                >
                  <div className="flex items-center gap-1 mb-0.5">
                    <Badge
                      variant={statusVariant[post.status] ?? "outline"}
                      className="h-4 text-[10px] px-1"
                    >
                      {post.status}
                    </Badge>
                  </div>
                  <p className="truncate">{post.content}</p>
                  {dateStr && (
                    <p className="text-muted-foreground">{formatTime(dateStr)}</p>
                  )}
                </div>
              )
            })}
            {dayPosts.length > 2 && (
              <p className="text-xs text-muted-foreground">
                +{dayPosts.length - 2} more
              </p>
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
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground text-sm">
              No posts yet. Create your first post in the{" "}
              <a href="/dashboard/composer" className="underline">
                Composer
              </a>
              .
            </p>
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
      <div className="space-y-4">
        {sorted.map(post => {
          const dateStr = post.scheduledAt || post.publishedAt
          const bgClass = platformBg[post.platform] ?? "bg-gray-500"
          return (
            <Card key={post.id}>
              <CardContent className="flex items-start gap-4 p-4">
                <div
                  className={`h-12 w-12 rounded-lg ${bgClass} flex items-center justify-center shrink-0`}
                >
                  <span className="text-white text-xs font-bold uppercase">
                    {post.platform.slice(0, 2)}
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant={statusVariant[post.status] ?? "outline"}>
                      {post.status}
                    </Badge>
                    <span className="text-xs text-muted-foreground capitalize">
                      {post.platform}
                    </span>
                  </div>
                  <p className="text-sm mb-2 line-clamp-2">{post.content}</p>
                  {post.tags && post.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-2">
                      {post.tags.slice(0, 5).map(tag => (
                        <Badge key={tag} variant="outline" className="text-xs h-5">
                          {tag}
                        </Badge>
                      ))}
                      {post.tags.length > 5 && (
                        <span className="text-xs text-muted-foreground">
                          +{post.tags.length - 5} more
                        </span>
                      )}
                    </div>
                  )}
                  {dateStr && (
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <span>{formatDateTime(dateStr)}</span>
                      <span>{formatTime(dateStr)}</span>
                    </div>
                  )}
                  {post.externalId && (
                    <p className="text-xs text-muted-foreground mt-1">
                      External ID: {post.externalId}
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Schedule</h1>
          <p className="text-muted-foreground mt-1">
            View and manage your scheduled and published posts
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={fetchPosts}
            disabled={loading}
            title="Refresh"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <Button
            variant={view === "calendar" ? "default" : "outline"}
            onClick={() => setView("calendar")}
          >
            Calendar
          </Button>
          <Button
            variant={view === "timeline" ? "default" : "outline"}
            onClick={() => setView("timeline")}
          >
            Timeline
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-400">
          {error}
        </div>
      )}

      {view === "calendar" ? (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>
                {new Date(year, month).toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                })}
              </CardTitle>

              <div className="flex gap-2">
                <Button variant="outline" size="icon" onClick={previousMonth}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" onClick={goToday}>
                  Today
                </Button>
                <Button variant="outline" size="icon" onClick={nextMonth}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
            {loading && (
              <CardDescription>Loading posts…</CardDescription>
            )}
          </CardHeader>

          <CardContent>
            <div className="grid grid-cols-7 gap-px bg-border">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
                <div
                  key={day}
                  className="bg-muted p-2 text-center text-sm font-medium"
                >
                  {day}
                </div>
              ))}
              {!loading && renderCalendarView()}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div>
          {loading ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground text-sm">Loading posts…</p>
              </CardContent>
            </Card>
          ) : (
            renderTimelineView()
          )}
        </div>
      )}
    </div>
  )
}
