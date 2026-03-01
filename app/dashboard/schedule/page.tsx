"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, CalendarDays, List } from "lucide-react"
import { PostData, Platform } from "@/types/social"
import { formatDate } from "@/utils/formatting"
import { PlatformIcon } from "@/components/icons/platform-icons"

const PLATFORM_LABEL: Record<Platform, string> = {
  facebook: "FB",
  instagram: "IG",
  tiktok: "TT",
  whatsapp: "WA",
  youtube: "YT",
}

export default function SchedulePage() {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [view, setView] = useState<"calendar" | "timeline">("calendar")
  const [posts, setPosts] = useState<PostData[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchPosts = async () => {
      setLoading(true)
      try {
        const res = await fetch("/api/v1/posts?status=scheduled&limit=300")
        if (res.ok) {
          const data = await res.json()
          setPosts(
            (data.posts ?? []).map((p: PostData & { scheduledAt: string; createdAt: string; updatedAt: string }) => ({
              ...p,
              scheduledAt: p.scheduledAt ? new Date(p.scheduledAt) : undefined,
              createdAt: new Date(p.createdAt),
              updatedAt: new Date(p.updatedAt),
            }))
          )
        }
      } finally {
        setLoading(false)
      }
    }
    fetchPosts()
  }, [])

  const handleDelete = async (postId: string) => {
    if (!confirm("Delete this scheduled post?")) return
    const res = await fetch(`/api/v1/posts/${postId}`, { method: "DELETE" })
    if (res.ok) {
      setPosts(prev => prev.filter(p => p.id !== postId))
    }
  }

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear()
    const month = date.getMonth()
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    return {
      daysInMonth: lastDay.getDate(),
      startingDayOfWeek: firstDay.getDay(),
      year,
      month,
    }
  }

  const getPostsForDate = (date: Date) =>
    posts.filter(post => {
      if (!post.scheduledAt) return false
      const d = new Date(post.scheduledAt)
      return (
        d.getDate() === date.getDate() &&
        d.getMonth() === date.getMonth() &&
        d.getFullYear() === date.getFullYear()
      )
    })

  const { daysInMonth, startingDayOfWeek, year, month } = getDaysInMonth(currentDate)

  const renderCalendarView = () => {
    const cells = []

    for (let i = 0; i < startingDayOfWeek; i++) {
      cells.push(<div key={`empty-${i}`} className="min-h-[110px] bg-muted/20 rounded" />)
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day)
      const dayPosts = getPostsForDate(date)
      const today = new Date()
      const isToday =
        date.getDate() === today.getDate() &&
        date.getMonth() === today.getMonth() &&
        date.getFullYear() === today.getFullYear()

      cells.push(
        <div
          key={day}
          className={`min-h-[110px] rounded border p-2 transition-colors ${
            isToday ? "bg-primary/5 border-primary" : "bg-card border-border hover:bg-muted/30"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span
              className={`text-sm font-medium w-6 h-6 flex items-center justify-center rounded-full ${
                isToday ? "bg-primary text-primary-foreground" : "text-foreground"
              }`}
            >
              {day}
            </span>
            {dayPosts.length > 0 && (
              <Badge variant="secondary" className="h-5 px-1.5 text-xs">{dayPosts.length}</Badge>
            )}
          </div>
          <div className="space-y-1">
            {dayPosts.slice(0, 2).map(post => (
              <div
                key={post.id}
                className="text-xs px-1.5 py-1 rounded bg-primary/10 border-l-2 border-primary"
              >
                <div className="flex items-center gap-1 mb-0.5">
                  <span className="font-semibold text-primary">{PLATFORM_LABEL[post.platform]}</span>
                  <span className="text-muted-foreground">
                    {new Date(post.scheduledAt!).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                <p className="truncate text-foreground">{post.content}</p>
              </div>
            ))}
            {dayPosts.length > 2 && (
              <p className="text-xs text-muted-foreground pl-1">+{dayPosts.length - 2} more</p>
            )}
          </div>
        </div>
      )
    }

    return cells
  }

  const renderTimelineView = () => {
    const sorted = [...posts].sort(
      (a, b) => new Date(a.scheduledAt!).getTime() - new Date(b.scheduledAt!).getTime()
    )

    if (sorted.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <CalendarDays className="h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-base font-medium">No scheduled posts</p>
          <p className="text-sm text-muted-foreground mt-1">Posts you schedule will appear here</p>
        </div>
      )
    }

    return (
      <div className="space-y-3">
        {sorted.map(post => (
          <Card key={post.id} className="hover:shadow-sm transition-shadow">
            <CardContent className="flex items-start gap-4 p-4">
              <PlatformIcon platform={post.platform} size={44} className="rounded-lg mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="outline" className="text-xs capitalize">{post.platform}</Badge>
                  <Badge variant="secondary" className="text-xs">{post.status}</Badge>
                </div>
                <p className="text-sm mb-2 line-clamp-2">{post.content}</p>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span>{formatDate(new Date(post.scheduledAt!), "MMM dd, yyyy")}</span>
                  <span>
                    {new Date(post.scheduledAt!).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0"
                onClick={() => handleDelete(post.id!)}
              >
                Delete
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Plan</h1>
          <p className="text-muted-foreground text-sm mt-0.5">View and manage your scheduled posts</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border bg-muted/40 p-1 gap-1">
            <Button
              variant={view === "calendar" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-3 text-xs"
              onClick={() => setView("calendar")}
            >
              <CalendarDays className="h-3.5 w-3.5 mr-1.5" />
              Calendar
            </Button>
            <Button
              variant={view === "timeline" ? "secondary" : "ghost"}
              size="sm"
              className="h-7 px-3 text-xs"
              onClick={() => setView("timeline")}
            >
              <List className="h-3.5 w-3.5 mr-1.5" />
              List
            </Button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24 text-muted-foreground text-sm">
          Loading scheduled posts...
        </div>
      ) : view === "calendar" ? (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">
                {new Date(year, month).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
              </CardTitle>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setCurrentDate(new Date(year, month - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 px-3 text-xs"
                  onClick={() => setCurrentDate(new Date())}
                >
                  Today
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setCurrentDate(new Date(year, month + 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-7 gap-1 mb-1">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => (
                <div key={d} className="py-2 text-center text-xs font-medium text-muted-foreground">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {renderCalendarView()}
            </div>
          </CardContent>
        </Card>
      ) : (
        renderTimelineView()
      )}
    </div>
  )
}
