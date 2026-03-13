"use client"

import { useState, useEffect, useCallback, useRef } from "react"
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
  Trash2,
  AlertTriangle,
  Upload,
  CheckCircle2,
  XCircle,
  X,
  LayoutGrid,
  Repeat2,
  Leaf,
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

const platformBg: Record<string, string> = {
  facebook: "bg-blue-500/10",
  instagram: "bg-pink-500/10",
  tiktok: "bg-gray-900/10",
  youtube: "bg-red-600/10",
}

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; dot: string }> = {
  scheduled: { label: "Scheduled", variant: "secondary", dot: "bg-amber-400" },
  published: { label: "Published", variant: "default", dot: "bg-green-400" },
  failed: { label: "Failed", variant: "destructive", dot: "bg-red-400" },
  draft: { label: "Draft", variant: "outline", dot: "bg-gray-400" },
  processing: { label: "Processing", variant: "outline", dot: "bg-blue-400" },
}

const ALL_STATUSES = ["all", "scheduled", "draft", "published", "failed"] as const
type StatusFilter = typeof ALL_STATUSES[number]
const ALL_PLATFORMS = ["all", "facebook", "instagram", "tiktok", "youtube"] as const
type PlatformFilter = typeof ALL_PLATFORMS[number]
type ViewType = "calendar" | "week" | "timeline" | "recurring" | "evergreen"

interface RecurringTemplate {
  id: string
  platform: string
  content: string
  frequency: string
  interval_value: number
  next_run_at: string | null
  end_at: string | null
  is_active: boolean
  created_at: string
}

interface EvergreenEntry {
  id: string
  post_id: string
  is_active: boolean
  recycle_count: number
  last_recycled_at: string | null
  content: string
  platform: string
}

interface BulkResult {
  created: number
  errors: Array<{ row: number; message: string }>
}

export default function SchedulePage() {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [weekStart, setWeekStart] = useState(() => getWeekStart(new Date()))
  const [view, setView] = useState<ViewType>("calendar")
  const [posts, setPosts] = useState<PostRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retrying, setRetrying] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>("all")
  const [recurring, setRecurring] = useState<RecurringTemplate[]>([])
  const [evergreen, setEvergreen] = useState<EvergreenEntry[]>([])
  const [loadingRecurring, setLoadingRecurring] = useState(false)
  const [loadingEvergreen, setLoadingEvergreen] = useState(false)
  const [deletingRecurring, setDeletingRecurring] = useState<string | null>(null)
  const [deletingEvergreen, setDeletingEvergreen] = useState<string | null>(null)
  const [csvImporting, setCsvImporting] = useState(false)
  const [csvResult, setCsvResult] = useState<BulkResult | null>(null)
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null)
  const csvInputRef = useRef<HTMLInputElement>(null)
  const [draggingPostId, setDraggingPostId] = useState<string | null>(null)

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), 5000)
  }

  const fetchPosts = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/v1/posts", { credentials: "include" })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setPosts(data.posts as PostRecord[])
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load posts")
    } finally {
      setLoading(false)
    }
  }, [])

  const fetchRecurring = useCallback(async () => {
    setLoadingRecurring(true)
    try {
      const res = await fetch("/api/v1/posts/recurring", { credentials: "include" })
      if (!res.ok) return
      const data = await res.json()
      setRecurring(data.recurring ?? [])
    } finally { setLoadingRecurring(false) }
  }, [])

  const fetchEvergreen = useCallback(async () => {
    setLoadingEvergreen(true)
    try {
      const res = await fetch("/api/v1/posts/evergreen", { credentials: "include" })
      if (!res.ok) return
      const data = await res.json()
      setEvergreen(data.evergreen ?? [])
    } finally { setLoadingEvergreen(false) }
  }, [])

  useEffect(() => {
    fetchPosts()
  }, [fetchPosts])

  useEffect(() => {
    if (view === "recurring") fetchRecurring()
    if (view === "evergreen") fetchEvergreen()
  }, [view, fetchRecurring, fetchEvergreen])

  const retryPost = useCallback(async (postId: string) => {
    setRetrying(postId)
    try {
      const res = await fetch(`/api/v1/posts/${postId}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ status: "scheduled" }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      await fetchPosts()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to retry post")
    } finally { setRetrying(null) }
  }, [fetchPosts])

  const deletePost = useCallback(async (postId: string) => {
    setDeleting(postId); setError(null)
    try {
      const res = await fetch(`/api/v1/posts/${postId}`, { method: "DELETE", credentials: "include" })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      setPosts((prev) => prev.filter((p) => p.id !== postId))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete post")
    } finally { setDeleting(null) }
  }, [])

  const reschedulePost = useCallback(async (postId: string, newDate: Date) => {
    try {
      const res = await fetch(`/api/v1/posts/${postId}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include",
        body: JSON.stringify({ scheduledAt: newDate.toISOString(), status: "scheduled" }),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      await fetchPosts()
      showNotification("success", `Post rescheduled to ${newDate.toLocaleDateString()}`)
    } catch {
      showNotification("error", "Failed to reschedule post")
    }
  }, [fetchPosts])

  const handleCSVFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ""
    setCsvImporting(true)
    setCsvResult(null)
    try {
      const text = await file.text()
      const res = await fetch("/api/v1/posts/bulk", {
        method: "POST",
        headers: { "Content-Type": "text/csv" },
        credentials: "include",
        body: text,
      })
      const data = await res.json()
      setCsvResult(data)
      if (data.created > 0) {
        showNotification("success", `Imported ${data.created} post${data.created !== 1 ? "s" : ""} from CSV`)
        await fetchPosts()
      } else {
        showNotification("error", "No posts were imported")
      }
    } catch {
      showNotification("error", "Failed to import CSV")
    } finally { setCsvImporting(false) }
  }

  const filteredPosts = posts.filter((p) => {
    const matchStatus = statusFilter === "all" || p.status === statusFilter
    const matchPlatform = platformFilter === "all" || p.platform === platformFilter
    return matchStatus && matchPlatform
  })

  const activePlatforms = Array.from(new Set(posts.map((p) => p.platform))) as Platform[]

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear(); const month = date.getMonth()
    const firstDay = new Date(year, month, 1); const lastDay = new Date(year, month + 1, 0)
    return { daysInMonth: lastDay.getDate(), startingDayOfWeek: firstDay.getDay(), year, month }
  }

  const getPostsForDate = (date: Date) =>
    filteredPosts.filter((post) => {
      const dateStr = post.scheduledAt || post.publishedAt
      if (!dateStr) return false
      const d = new Date(dateStr)
      return d.getDate() === date.getDate() && d.getMonth() === date.getMonth() && d.getFullYear() === date.getFullYear()
    })

  const { daysInMonth, startingDayOfWeek, year, month } = getDaysInMonth(currentDate)

  const previousMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1))
  const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1))
  const goToday = () => setCurrentDate(new Date())
  const prevWeek = () => setWeekStart(new Date(weekStart.getTime() - 7 * 86400000))
  const nextWeek = () => setWeekStart(new Date(weekStart.getTime() + 7 * 86400000))
  const goTodayWeek = () => setWeekStart(getWeekStart(new Date()))

  const formatTime = (dateStr: string) => new Date(dateStr).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  const formatDateTime = (dateStr: string) => new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
  const monthLabel = new Date(year, month).toLocaleDateString("en-US", { month: "long", year: "numeric" })

  const handleDragStart = (e: React.DragEvent, postId: string) => {
    setDraggingPostId(postId)
    e.dataTransfer.setData("text/plain", postId)
    e.dataTransfer.effectAllowed = "move"
  }
  const handleDragEnd = () => setDraggingPostId(null)
  const handleDrop = (e: React.DragEvent, targetDate: Date) => {
    e.preventDefault()
    const postId = e.dataTransfer.getData("text/plain")
    if (!postId) return
    const post = posts.find((p) => p.id === postId)
    if (!post) return
    const existing = new Date(post.scheduledAt || post.publishedAt || post.createdAt)
    const newDate = new Date(targetDate)
    newDate.setHours(existing.getHours(), existing.getMinutes(), 0, 0)
    reschedulePost(postId, newDate)
    setDraggingPostId(null)
  }
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = "move" }

  const renderCalendarView = () => {
    const days = []
    const today = new Date()
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(<div key={`empty-${i}`} className="min-h-[110px] bg-muted/10 rounded-lg" />)
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day)
      const dayPosts = getPostsForDate(date)
      const isToday = date.getDate() === today.getDate() && date.getMonth() === today.getMonth() && date.getFullYear() === today.getFullYear()
      days.push(
        <div
          key={day}
          onDragOver={handleDragOver}
          onDrop={(e) => handleDrop(e, date)}
          className={`min-h-[110px] rounded-lg border p-2 transition-colors ${
            isToday ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-accent/20"
          }`}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className={`text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full ${isToday ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{day}</span>
            {dayPosts.length > 0 && <Badge variant="secondary" className="h-4 text-[10px] px-1.5">{dayPosts.length}</Badge>}
          </div>
          <div className="space-y-1">
            {dayPosts.slice(0, 2).map((post) => {
              const dateStr = post.scheduledAt || post.publishedAt
              const borderClass = platformColors[post.platform as Platform] ?? "border-l-gray-400"
              const status = statusConfig[post.status] ?? statusConfig.draft
              return (
                <div
                  key={post.id}
                  draggable={post.status === "scheduled" || post.status === "draft"}
                  onDragStart={(e) => handleDragStart(e, post.id)}
                  onDragEnd={handleDragEnd}
                  className={`text-[11px] p-1.5 rounded border-l-2 bg-muted/50 cursor-grab active:cursor-grabbing ${borderClass} ${draggingPostId === post.id ? "opacity-50" : ""}`}
                >
                  <div className="flex items-center gap-1 mb-0.5">
                    <span className={`inline-block h-1.5 w-1.5 rounded-full shrink-0 ${status.dot}`} />
                    <span className="truncate text-muted-foreground">{post.content}</span>
                  </div>
                  {dateStr && <p className="text-muted-foreground/70">{formatTime(dateStr)}</p>}
                </div>
              )
            })}
            {dayPosts.length > 2 && <p className="text-[10px] text-muted-foreground px-1">+{dayPosts.length - 2} more</p>}
          </div>
        </div>
      )
    }
    return days
  }

  const renderWeekView = () => {
    const days: Date[] = []
    for (let i = 0; i < 7; i++) {
      days.push(new Date(weekStart.getTime() + i * 86400000))
    }
    const today = new Date()
    const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

    return (
      <div className="grid grid-cols-7 gap-1 min-h-[400px]">
        {days.map((date, i) => {
          const dayPosts = getPostsForDate(date)
          const isToday = date.toDateString() === today.toDateString()
          return (
            <div
              key={i}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, date)}
              className={`rounded-lg border flex flex-col min-h-[400px] transition-colors ${
                isToday ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-accent/10"
              }`}
            >
              <div className={`px-2 py-2 border-b text-center sticky top-0 ${isToday ? "bg-primary/10" : "bg-muted/30"}`}>
                <p className="text-[10px] font-semibold text-muted-foreground">{DAY_NAMES[date.getDay()]}</p>
                <p className={`text-sm font-bold ${isToday ? "text-primary" : ""}`}>{date.getDate()}</p>
              </div>
              <div className="flex-1 p-1.5 space-y-1.5 overflow-y-auto">
                {dayPosts.map((post) => {
                  const dateStr = post.scheduledAt || post.publishedAt
                  const bgClass = platformBg[post.platform] ?? "bg-muted/50"
                  return (
                    <div
                      key={post.id}
                      draggable={post.status === "scheduled" || post.status === "draft"}
                      onDragStart={(e) => handleDragStart(e, post.id)}
                      onDragEnd={handleDragEnd}
                      className={`rounded-md p-1.5 text-[10px] cursor-grab active:cursor-grabbing ${bgClass} ${draggingPostId === post.id ? "opacity-40" : ""}`}
                    >
                      <div className="flex items-center gap-1 mb-0.5">
                        <PlatformIcon platform={post.platform} size={10} />
                        <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${statusConfig[post.status]?.dot ?? "bg-gray-400"}`} />
                      </div>
                      <p className="line-clamp-2 text-foreground">{post.content}</p>
                      {dateStr && <p className="text-muted-foreground mt-0.5">{formatTime(dateStr)}</p>}
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  const renderTimelineView = () => {
    if (filteredPosts.length === 0) {
      return (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
              <CalendarDays className="h-6 w-6 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium mb-1">No posts found</p>
            <p className="text-xs text-muted-foreground mb-4 text-center">
              {statusFilter !== "all" || platformFilter !== "all" ? "Try adjusting your filters" : "Create your first post to get started"}
            </p>
            <Link href="/dashboard/composer"><Button size="sm" variant="outline"><Plus className="mr-1.5 h-3.5 w-3.5" />Create Post</Button></Link>
          </CardContent>
        </Card>
      )
    }

    const sorted = [...filteredPosts].sort((a, b) => {
      const aDate = a.scheduledAt || a.publishedAt || a.createdAt
      const bDate = b.scheduledAt || b.publishedAt || b.createdAt
      return new Date(aDate).getTime() - new Date(bDate).getTime()
    })

    return (
      <div className="space-y-3">
        {sorted.map((post) => {
          const dateStr = post.scheduledAt || post.publishedAt
          const status = statusConfig[post.status] ?? statusConfig.draft
          const borderClass = platformColors[post.platform as Platform] ?? "border-l-gray-400"
          const isDeleting = deleting === post.id
          const isDeletable = post.status === "draft" || post.status === "scheduled" || post.status === "failed"
          return (
            <div
              key={post.id}
              draggable={post.status === "scheduled" || post.status === "draft"}
              onDragStart={(e) => handleDragStart(e, post.id)}
              onDragEnd={handleDragEnd}
              className={`flex items-start gap-4 p-4 rounded-xl border border-l-4 bg-card hover:bg-accent/20 transition-colors ${borderClass} ${isDeleting ? "opacity-50 pointer-events-none" : ""} ${draggingPostId === post.id ? "opacity-40" : ""} cursor-grab active:cursor-grabbing`}
            >
              <PlatformIcon platform={post.platform} size={36} className="shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <span className={`inline-block h-2 w-2 rounded-full shrink-0 ${status.dot}`} />
                    <Badge variant={status.variant} className="h-5 text-xs">{status.label}</Badge>
                  </div>
                  <span className="text-xs text-muted-foreground capitalize">{post.platform}</span>
                  {isDeletable && (
                    <Button size="sm" variant="ghost" className="ml-auto h-6 w-6 p-0 text-muted-foreground hover:text-destructive" onClick={() => deletePost(post.id)} disabled={isDeleting} title="Delete post">
                      {isDeleting ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                    </Button>
                  )}
                </div>
                <p className="text-sm mb-2 line-clamp-2">{post.content}</p>
                {post.tags && post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-2">
                    {post.tags.slice(0, 5).map((tag) => <Badge key={tag} variant="outline" className="text-[10px] h-4 px-1.5">{tag}</Badge>)}
                    {post.tags.length > 5 && <span className="text-xs text-muted-foreground">+{post.tags.length - 5} more</span>}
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
                    <span className="flex items-center gap-1 text-xs text-muted-foreground"><Heart className="h-3 w-3 text-pink-500" />{formatCompactNumber(post.stats.likes)}</span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground"><MessageSquare className="h-3 w-3 text-blue-500" />{formatCompactNumber(post.stats.comments)}</span>
                    <span className="flex items-center gap-1 text-xs text-muted-foreground"><Share2 className="h-3 w-3 text-green-500" />{formatCompactNumber(post.stats.shares)}</span>
                    {post.stats.reach > 0 && <span className="flex items-center gap-1 text-xs text-muted-foreground"><Eye className="h-3 w-3 text-orange-500" />{formatCompactNumber(post.stats.reach)}</span>}
                  </div>
                )}
                {post.status === "failed" && (
                  <div className="mt-2 flex items-center gap-3">
                    {post.errorMessage && (
                      <p className="text-xs text-destructive truncate max-w-xs flex items-center gap-1" title={post.errorMessage}>
                        <AlertTriangle className="h-3 w-3 shrink-0" />{post.errorMessage}
                      </p>
                    )}
                    <Button size="sm" variant="outline" className="h-6 text-xs px-2.5 gap-1" disabled={retrying === post.id} onClick={() => retryPost(post.id)}>
                      <RefreshCw className={`h-3 w-3 ${retrying === post.id ? "animate-spin" : ""}`} />Retry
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

  const renderRecurringView = () => (
    <div className="space-y-3">
      {loadingRecurring ? (
        Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-20 rounded-xl border bg-muted/20 animate-pulse" />)
      ) : recurring.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center gap-2">
            <Repeat2 className="h-10 w-10 text-muted-foreground" />
            <p className="text-sm font-medium">No recurring posts</p>
            <p className="text-xs text-muted-foreground">Create a post in the composer and enable &quot;Recurring&quot;</p>
            <Link href="/dashboard/composer"><Button size="sm" variant="outline" className="mt-2"><Plus className="mr-1.5 h-3.5 w-3.5" />Create Recurring Post</Button></Link>
          </CardContent>
        </Card>
      ) : recurring.map((r) => (
        <div key={r.id} className={`flex items-start gap-4 p-4 rounded-xl border bg-card hover:bg-accent/20 transition-colors ${platformColors[r.platform as Platform] ?? "border-l-gray-400"} border-l-4`}>
          <PlatformIcon platform={r.platform} size={32} className="shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <Badge variant="secondary" className="h-5 text-xs gap-1"><Repeat2 className="h-3 w-3" />{r.frequency}</Badge>
              {r.is_active ? <Badge variant="default" className="h-5 text-xs bg-green-500/20 text-green-700 hover:bg-green-500/30">Active</Badge> : <Badge variant="outline" className="h-5 text-xs">Paused</Badge>}
              <span className="text-xs text-muted-foreground capitalize">{r.platform}</span>
              <Button size="sm" variant="ghost" className="ml-auto h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                disabled={deletingRecurring === r.id}
                onClick={async () => {
                  setDeletingRecurring(r.id)
                  await fetch(`/api/v1/posts/recurring?id=${r.id}`, { method: "DELETE", credentials: "include" })
                  setRecurring((prev) => prev.filter((x) => x.id !== r.id))
                  setDeletingRecurring(null)
                }}>
                {deletingRecurring === r.id ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
              </Button>
            </div>
            <p className="text-sm mb-1 line-clamp-2">{r.content}</p>
            <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
              {r.next_run_at && <span className="flex items-center gap-1"><Clock className="h-3 w-3" />Next: {formatDateTime(r.next_run_at)}</span>}
              {r.end_at && <span>Ends: {formatDateTime(r.end_at)}</span>}
            </div>
          </div>
        </div>
      ))}
    </div>
  )

  const renderEvergreenView = () => (
    <div className="space-y-3">
      {loadingEvergreen ? (
        Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-20 rounded-xl border bg-muted/20 animate-pulse" />)
      ) : evergreen.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center gap-2">
            <Leaf className="h-10 w-10 text-green-500" />
            <p className="text-sm font-medium">No evergreen posts</p>
            <p className="text-xs text-muted-foreground">Mark a post as Evergreen in the composer to auto-recycle it</p>
            <Link href="/dashboard/composer"><Button size="sm" variant="outline" className="mt-2"><Plus className="mr-1.5 h-3.5 w-3.5" />Create Evergreen Post</Button></Link>
          </CardContent>
        </Card>
      ) : evergreen.map((e) => (
        <div key={e.id} className={`flex items-start gap-4 p-4 rounded-xl border bg-card hover:bg-accent/20 transition-colors ${platformColors[e.platform as Platform] ?? "border-l-gray-400"} border-l-4`}>
          <PlatformIcon platform={e.platform} size={32} className="shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <Badge variant="secondary" className="h-5 text-xs gap-1 text-green-700 bg-green-500/20 hover:bg-green-500/30"><Leaf className="h-3 w-3" />Evergreen</Badge>
              <span className="text-xs text-muted-foreground">Recycled {e.recycle_count}x</span>
              {e.last_recycled_at && <span className="text-xs text-muted-foreground">Last: {formatDateTime(e.last_recycled_at)}</span>}
              <Button size="sm" variant="ghost" className="ml-auto h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                disabled={deletingEvergreen === e.id}
                onClick={async () => {
                  setDeletingEvergreen(e.id)
                  await fetch(`/api/v1/posts/evergreen?id=${e.id}`, { method: "DELETE", credentials: "include" })
                  setEvergreen((prev) => prev.filter((x) => x.id !== e.id))
                  setDeletingEvergreen(null)
                }}>
                {deletingEvergreen === e.id ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
              </Button>
            </div>
            <p className="text-sm line-clamp-2">{e.content}</p>
          </div>
        </div>
      ))}
    </div>
  )

  const weekLabel = (() => {
    const end = new Date(weekStart.getTime() + 6 * 86400000)
    const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }
    return `${weekStart.toLocaleDateString("en-US", opts)} – ${end.toLocaleDateString("en-US", { ...opts, year: "numeric" })}`
  })()

  const showFilters = view === "calendar" || view === "week" || view === "timeline"

  return (
    <div className="p-6">
      <div className="max-w-6xl mx-auto space-y-6">
      {notification && (
        <div className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-sm ${
          notification.type === "success" ? "bg-green-500/10 border-green-500/30 text-green-600 dark:text-green-400" : "bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400"
        }`}>
          {notification.type === "success" ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <XCircle className="h-4 w-4 shrink-0" />}
          <span className="flex-1">{notification.message}</span>
          <button onClick={() => setNotification(null)}><X className="h-3.5 w-3.5 opacity-60 hover:opacity-100" /></button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Schedule</h1>
          <p className="text-sm text-muted-foreground mt-0.5">View and manage your scheduled and published posts</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="outline" size="icon" className="h-8 w-8" onClick={fetchPosts} disabled={loading} title="Refresh">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>

          <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => csvInputRef.current?.click()} disabled={csvImporting}>
            <Upload className={`h-3.5 w-3.5 ${csvImporting ? "animate-spin" : ""}`} />
            {csvImporting ? "Importing…" : "Import CSV"}
          </Button>
          <input ref={csvInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleCSVFile} />

          <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
            <button onClick={() => setView("calendar")} className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${view === "calendar" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
              <CalendarDays className="h-3.5 w-3.5" />Calendar
            </button>
            <button onClick={() => setView("week")} className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${view === "week" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
              <LayoutGrid className="h-3.5 w-3.5" />Week
            </button>
            <button onClick={() => setView("timeline")} className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${view === "timeline" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
              <LayoutList className="h-3.5 w-3.5" />Timeline
            </button>
            <button onClick={() => setView("recurring")} className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${view === "recurring" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
              <Repeat2 className="h-3.5 w-3.5" />Recurring
            </button>
            <button onClick={() => setView("evergreen")} className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${view === "evergreen" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
              <Leaf className="h-3.5 w-3.5" />Evergreen
            </button>
          </div>

          <Link href="/dashboard/composer">
            <Button size="sm" className="h-8 gap-1.5 text-xs"><Plus className="h-3.5 w-3.5" />New Post</Button>
          </Link>
        </div>
      </div>

      {csvResult && (
        <div className={`rounded-lg border px-4 py-3 text-sm ${csvResult.created > 0 ? "bg-green-500/10 border-green-500/30" : "bg-muted"}`}>
          <p className="font-medium">{csvResult.created} post{csvResult.created !== 1 ? "s" : ""} imported</p>
          {csvResult.errors.length > 0 && (
            <ul className="mt-1 space-y-0.5">
              {csvResult.errors.slice(0, 5).map((e) => (
                <li key={e.row} className="text-xs text-destructive">Row {e.row}: {e.message}</li>
              ))}
              {csvResult.errors.length > 5 && <li className="text-xs text-muted-foreground">…and {csvResult.errors.length - 5} more errors</li>}
            </ul>
          )}
          <button onClick={() => setCsvResult(null)} className="mt-1 text-xs text-muted-foreground hover:text-foreground">Dismiss</button>
        </div>
      )}

      {showFilters && (
        <div className="flex flex-wrap gap-2 items-center">
          <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
            {ALL_STATUSES.map((s) => (
              <button key={s} onClick={() => setStatusFilter(s)}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium capitalize transition-colors ${statusFilter === s ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                {s !== "all" && <span className={`h-1.5 w-1.5 rounded-full ${statusConfig[s]?.dot ?? "bg-gray-400"}`} />}
                {s === "all" ? "All" : statusConfig[s]?.label ?? s}
              </button>
            ))}
          </div>
          {activePlatforms.length > 1 && (
            <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
              <button onClick={() => setPlatformFilter("all")} className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${platformFilter === "all" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>All</button>
              {activePlatforms.map((p) => (
                <button key={p} onClick={() => setPlatformFilter(p)} className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${platformFilter === p ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                  <PlatformIcon platform={p} size={13} /><span className="capitalize">{p}</span>
                </button>
              ))}
            </div>
          )}
          {!loading && <span className="text-xs text-muted-foreground ml-auto">{filteredPosts.length} post{filteredPosts.length !== 1 ? "s" : ""}{(statusFilter !== "all" || platformFilter !== "all") && " (filtered)"}</span>}
        </div>
      )}

      {error && <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">{error}</div>}

      {view === "calendar" && (
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{monthLabel}</CardTitle>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" className="h-7 w-7" onClick={previousMonth}><ChevronLeft className="h-3.5 w-3.5" /></Button>
                <Button variant="outline" size="sm" className="h-7 text-xs px-2.5" onClick={goToday}>Today</Button>
                <Button variant="outline" size="icon" className="h-7 w-7" onClick={nextMonth}><ChevronRight className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            <div className="grid grid-cols-7 gap-1 mb-1">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                <div key={day} className="py-2 text-center text-xs font-semibold text-muted-foreground">{day}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {!loading && renderCalendarView()}
              {loading && Array.from({ length: 35 }).map((_, i) => <div key={i} className="min-h-[110px] rounded-lg border bg-muted/20 animate-pulse" />)}
            </div>
          </CardContent>
        </Card>
      )}

      {view === "week" && (
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{weekLabel}</CardTitle>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" className="h-7 w-7" onClick={prevWeek}><ChevronLeft className="h-3.5 w-3.5" /></Button>
                <Button variant="outline" size="sm" className="h-7 text-xs px-2.5" onClick={goTodayWeek}>This Week</Button>
                <Button variant="outline" size="icon" className="h-7 w-7" onClick={nextWeek}><ChevronRight className="h-3.5 w-3.5" /></Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="px-4 pb-4">
            {loading ? (
              <div className="grid grid-cols-7 gap-1 min-h-[200px]">
                {Array.from({ length: 7 }).map((_, i) => <div key={i} className="rounded-lg border bg-muted/20 animate-pulse" />)}
              </div>
            ) : renderWeekView()}
          </CardContent>
        </Card>
      )}

      {view === "timeline" && (
        <div>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-24 rounded-xl border bg-muted/20 animate-pulse" />)}
            </div>
          ) : renderTimelineView()}
        </div>
      )}

      {view === "recurring" && renderRecurringView()}
      {view === "evergreen" && renderEvergreenView()}
      </div>
    </div>
  )
}

function getWeekStart(date: Date): Date {
  const d = new Date(date)
  const day = d.getDay()
  d.setDate(d.getDate() - day)
  d.setHours(0, 0, 0, 0)
  return d
}
