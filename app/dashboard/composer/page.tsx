"use client"

import { useState, useRef, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Image as ImageIcon,
  Smile,
  Hash,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Plus,
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  ThumbsUp,
  Share2,
} from "lucide-react"
import { Platform } from "@/types/social"
import { useAccounts } from "@/contexts/AccountsContext"
import { PlatformIcon } from "@/components/icons/platform-icons"
import Link from "next/link"

const PLATFORM_LABEL: Record<Platform, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  whatsapp: "WhatsApp",
  youtube: "YouTube",
}

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"))
const MINUTES = ["00", "15", "30", "45"]
const PERIODS = ["AM", "PM"]

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
]

function MiniCalendar({
  selected,
  onSelect,
}: {
  selected: Date | null
  onSelect: (d: Date) => void
}) {
  const [view, setView] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })

  const firstDay = new Date(view.year, view.month, 1).getDay()
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate()
  const today = new Date()

  const cells: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]

  const prev = () =>
    setView(v => {
      const d = new Date(v.year, v.month - 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })
  const next = () =>
    setView(v => {
      const d = new Date(v.year, v.month + 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })

  return (
    <div className="w-full select-none">
      <div className="flex items-center justify-between mb-2">
        <button onClick={prev} className="p-1 rounded hover:bg-muted">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm font-semibold">
          {MONTHS[view.month]} {view.year}
        </span>
        <button onClick={next} className="p-1 rounded hover:bg-muted">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-7 mb-1">
        {["Su","Mo","Tu","We","Th","Fr","Sa"].map(d => (
          <div key={d} className="text-center text-xs font-medium text-muted-foreground py-1">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px">
        {cells.map((day, i) => {
          if (!day) return <div key={`e-${i}`} />
          const date = new Date(view.year, view.month, day)
          const isToday =
            date.getDate() === today.getDate() &&
            date.getMonth() === today.getMonth() &&
            date.getFullYear() === today.getFullYear()
          const isSelected =
            selected &&
            date.getDate() === selected.getDate() &&
            date.getMonth() === selected.getMonth() &&
            date.getFullYear() === selected.getFullYear()
          return (
            <button
              key={day}
              onClick={() => onSelect(date)}
              className={`text-xs h-7 w-7 mx-auto flex items-center justify-center rounded-full transition-colors ${
                isSelected
                  ? "bg-primary text-primary-foreground font-semibold"
                  : isToday
                  ? "border border-primary text-primary font-semibold"
                  : "hover:bg-muted text-foreground"
              }`}
            >
              {day}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default function ComposerPage() {
  const { accounts } = useAccounts()
  const router = useRouter()

  const [selectedAccountId, setSelectedAccountId] = useState<string>("")
  const [content, setContent] = useState("")
  const [mediaFiles, setMediaFiles] = useState<File[]>([])
  const [mediaUrls, setMediaUrls] = useState<(string | null)[]>([])
  const [uploadingIndexes, setUploadingIndexes] = useState<Set<number>>(new Set())
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Fetch (and cache) the user's storage key once per session
  const storageKeyRef = useRef<string | null>(null)
  const getStorageKey = useCallback(async (): Promise<string | null> => {
    if (storageKeyRef.current) return storageKeyRef.current
    try {
      const res = await fetch("/api/v1/storage/upload")
      if (!res.ok) return null
      const data = await res.json()
      storageKeyRef.current = data.storageKey ?? null
      return storageKeyRef.current
    } catch {
      return null
    }
  }, [])

  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [scheduleDate, setScheduleDate] = useState<Date | null>(null)
  const [scheduleHour, setScheduleHour] = useState("09")
  const [scheduleMinute, setScheduleMinute] = useState("00")
  const [schedulePeriod, setSchedulePeriod] = useState("AM")

  const fileInputRef = useRef<HTMLInputElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const selectedAccount = accounts.find(a => a.accountId === selectedAccountId)

  const insertText = (text: string) => {
    const el = textareaRef.current
    if (!el) return
    const start = el.selectionStart
    const end = el.selectionEnd
    const next = content.slice(0, start) + text + content.slice(end)
    setContent(next)
    setTimeout(() => {
      el.selectionStart = el.selectionEnd = start + text.length
      el.focus()
    }, 0)
  }

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return
    const newFiles = Array.from(e.target.files)
    const startIndex = mediaFiles.length

    // Append files immediately so previews show right away
    setMediaFiles(prev => [...prev, ...newFiles])
    setMediaUrls(prev => [...prev, ...newFiles.map(() => null)])
    setUploadingIndexes(prev => {
      const next = new Set(prev)
      newFiles.forEach((_, i) => next.add(startIndex + i))
      return next
    })

    // Upload each file to Azure
    const key = await getStorageKey()
    const platform = accounts.find(a => a.accountId === selectedAccountId)?.platform ?? "general"

    await Promise.all(
      newFiles.map(async (file, i) => {
        const idx = startIndex + i
        if (!key) {
          // No storage key — leave URL as null (post will submit without this media URL)
          setUploadingIndexes(prev => { const n = new Set(prev); n.delete(idx); return n })
          return
        }
        try {
          const fd = new FormData()
          fd.append("file", file)
          fd.append("platform", platform)
          const res = await fetch("/api/v1/storage/upload", {
            method: "POST",
            headers: { "X-Storage-Key": key },
            body: fd,
          })
          if (res.ok) {
            const data = await res.json()
            setMediaUrls(prev => {
              const next = [...prev]
              next[idx] = data.url as string
              return next
            })
          }
        } finally {
          setUploadingIndexes(prev => { const n = new Set(prev); n.delete(idx); return n })
        }
      })
    )

    // Reset the input so the same file can be re-selected if needed
    e.target.value = ""
  }

  const handleRemoveMedia = (index: number) => {
    setMediaFiles(prev => prev.filter((_, i) => i !== index))
    setMediaUrls(prev => prev.filter((_, i) => i !== index))
    setUploadingIndexes(prev => {
      const next = new Set<number>()
      prev.forEach(i => { if (i !== index) next.add(i > index ? i - 1 : i) })
      return next
    })
  }

  const buildScheduledAt = (): string | null => {
    if (!scheduleDate) return null
    let hour = parseInt(scheduleHour, 10)
    if (schedulePeriod === "PM" && hour !== 12) hour += 12
    if (schedulePeriod === "AM" && hour === 12) hour = 0
    const d = new Date(scheduleDate)
    d.setHours(hour, parseInt(scheduleMinute, 10), 0, 0)
    return d.toISOString()
  }

  const submitPost = async (mode: "draft" | "schedule" | "publish") => {
    if (!selectedAccountId) { setError("Select an account first."); return }
    if (!content.trim()) { setError("Write something first."); return }
    if (mode === "schedule" && !scheduleDate) { setError("Pick a date to schedule."); return }
    if (uploadingIndexes.size > 0) { setError("Please wait for media to finish uploading."); return }

    setError(null)
    setIsSubmitting(true)
    try {
      const uploadedUrls = mediaUrls.filter((u): u is string => u !== null)
      const body: Record<string, unknown> = {
        content,
        accountIds: [selectedAccountId],
        status: mode === "draft" ? "draft" : mode === "schedule" ? "scheduled" : "published",
        ...(uploadedUrls.length > 0 ? { mediaUrls: uploadedUrls, mediaSource: "local" } : {}),
      }
      if (mode === "schedule") {
        body.scheduledAt = buildScheduledAt()
      }

      const res = await fetch("/api/v1/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Failed to submit post")
      }

      if (mode === "draft") {
        setContent("")
        setSelectedAccountId("")
        setMediaFiles([])
        setMediaUrls([])
      } else {
        router.push("/dashboard/schedule")
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setIsSubmitting(false)
    }
  }

  const charCount = content.length
  const maxChars = 2200

  return (
    <div className="flex flex-col h-[calc(100vh-56px)]">
      {/* Top bar */}
      <div className="flex items-center justify-between px-6 py-3 border-b bg-card shrink-0">
        <h1 className="text-base font-semibold">Create a post</h1>
        {error && (
          <p className="text-sm text-destructive">{error}</p>
        )}
      </div>

      {/* Main body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left panel */}
        <div className="w-[460px] shrink-0 flex flex-col border-r bg-background overflow-y-auto">
          {/* Publish to */}
          <div className="px-5 pt-5 pb-4 border-b">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              Publish to
            </p>
            {accounts.length === 0 ? (
              <div className="rounded-lg border border-dashed p-4 text-center">
                <p className="text-sm text-muted-foreground mb-2">No accounts connected</p>
                <Link href="/dashboard/accounts">
                  <Button size="sm" variant="outline">
                    <Plus className="h-3.5 w-3.5 mr-1.5" />
                    Connect account
                  </Button>
                </Link>
              </div>
            ) : (
              <Select value={selectedAccountId} onValueChange={setSelectedAccountId}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select an account...">
                    {selectedAccount ? (
                      <div className="flex items-center gap-2">
                        <PlatformIcon platform={selectedAccount.platform} size={20} className="rounded" />
                        <span className="truncate">{selectedAccount.displayName}</span>
                        <Badge variant="outline" className="text-xs capitalize ml-auto">
                          {PLATFORM_LABEL[selectedAccount.platform]}
                        </Badge>
                      </div>
                    ) : undefined}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {accounts.map(account => (
                    <SelectItem key={account.accountId} value={account.accountId}>
                      <div className="flex items-center gap-2">
                        <PlatformIcon platform={account.platform} size={20} className="rounded" />
                        <span>{account.displayName}</span>
                        <span className="text-xs text-muted-foreground ml-1 capitalize">
                          {PLATFORM_LABEL[account.platform]}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Caption */}
          <div className="px-5 pt-4 pb-2 flex-1">
            <div className="flex items-center gap-3 mb-3 border-b">
              <button className="pb-2 text-sm font-semibold border-b-2 border-foreground -mb-px">
                Your post
              </button>
            </div>

            <Textarea
              ref={textareaRef}
              placeholder="Write your caption, then customize it for each social network"
              value={content}
              onChange={e => setContent(e.target.value)}
              className="min-h-[180px] resize-none border-0 p-0 shadow-none focus-visible:ring-0 text-sm"
            />

            {/* Media previews */}
            {mediaFiles.length > 0 && (
              <div className="grid grid-cols-3 gap-2 mt-3">
                {mediaFiles.map((file, index) => (
                  <div key={index} className="relative group aspect-square rounded-lg overflow-hidden bg-muted">
                    {file.type.startsWith("image/") ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={URL.createObjectURL(file)}
                        alt={file.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ImageIcon className="h-6 w-6 text-muted-foreground" />
                      </div>
                    )}
                    {/* Upload progress overlay */}
                    {uploadingIndexes.has(index) && (
                      <div className="absolute inset-0 bg-background/60 flex items-center justify-center">
                        <div className="h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                      </div>
                    )}
                    {/* Uploaded indicator */}
                    {!uploadingIndexes.has(index) && mediaUrls[index] && (
                      <div className="absolute bottom-1 left-1 h-4 w-4 rounded-full bg-green-500 flex items-center justify-center">
                        <svg className="h-2.5 w-2.5 text-white" viewBox="0 0 10 10" fill="none">
                          <path d="M2 5l2.5 2.5L8 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                    )}
                    <button
                      onClick={() => handleRemoveMedia(index)}
                      className="absolute top-1 right-1 h-5 w-5 rounded-full bg-foreground/70 text-background flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Toolbar */}
          <div className="px-5 py-3 border-t flex items-center justify-between">
            <div className="flex items-center gap-1">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,video/*"
                onChange={handleMediaUpload}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="h-8 w-8 flex items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                title="Add image or video"
              >
                <ImageIcon className="h-4 w-4" />
              </button>
              <button
                onClick={() => insertText(" 😊")}
                className="h-8 w-8 flex items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                title="Add emoji"
              >
                <Smile className="h-4 w-4" />
              </button>
              <button
                onClick={() => insertText(" #")}
                className="h-8 w-8 flex items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                title="Add hashtag"
              >
                <Hash className="h-4 w-4" />
              </button>
            </div>
            <span className={`text-xs tabular-nums ${charCount > maxChars ? "text-destructive" : "text-muted-foreground"}`}>
              {charCount}/{maxChars}
            </span>
          </div>
        </div>

        {/* Center — live preview */}
        <div className="flex-1 flex items-start justify-center pt-10 px-8 bg-muted/30 overflow-y-auto">
          <div className="w-full max-w-sm">
            <p className="text-xs text-muted-foreground text-center mb-4 uppercase tracking-wider font-medium">
              Preview
            </p>
            <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
              {/* Post header */}
              <div className="flex items-center gap-3 px-4 pt-4 pb-3">
                <div className="relative shrink-0">
                  <div className="h-9 w-9 rounded-full overflow-hidden bg-muted flex items-center justify-center">
                    {selectedAccount?.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={selectedAccount.avatarUrl}
                        alt={selectedAccount.displayName}
                        className="h-full w-full object-cover"
                      />
                    ) : selectedAccount ? (
                      <span className="text-sm font-semibold text-muted-foreground">
                        {selectedAccount.displayName
                          .split(" ")
                          .slice(0, 2)
                          .map(w => w[0]?.toUpperCase() ?? "")
                          .join("")}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">?</span>
                    )}
                  </div>
                  {selectedAccount && (
                    <div className="absolute -bottom-0.5 -right-0.5 rounded-full bg-card p-px">
                      <PlatformIcon platform={selectedAccount.platform} size={14} className="rounded-full" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-tight truncate">
                    {selectedAccount?.displayName ?? "Select an account"}
                  </p>
                  {selectedAccount && (
                    <p className="text-xs text-muted-foreground capitalize">
                      {PLATFORM_LABEL[selectedAccount.platform]}
                    </p>
                  )}
                </div>
              </div>

              {/* Caption */}
              <div className="px-4 pb-3">
                {content ? (
                  <p className="text-sm whitespace-pre-wrap break-words">{content}</p>
                ) : (
                  <p className="text-sm text-muted-foreground italic">
                    Your caption will appear here...
                  </p>
                )}
              </div>

              {/* Image placeholder or uploaded */}
              {mediaFiles.length > 0 ? (
                <div className="aspect-video bg-muted overflow-hidden">
                  {mediaFiles[0].type.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={URL.createObjectURL(mediaFiles[0])}
                      alt="preview"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <ImageIcon className="h-10 w-10 text-muted-foreground" />
                    </div>
                  )}
                </div>
              ) : (
                <div className="aspect-video bg-muted flex items-center justify-center">
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <ImageIcon className="h-10 w-10" />
                    <span className="text-xs">No media added</span>
                  </div>
                </div>
              )}

              {/* Platform-specific engagement row */}
              {(!selectedAccount || selectedAccount.platform === "facebook") && (
                <div className="px-4 py-3 flex items-center gap-4 border-t">
                  <button className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
                    <ThumbsUp className="h-3.5 w-3.5" />
                    Like
                  </button>
                  <button className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
                    <MessageCircle className="h-3.5 w-3.5" />
                    Comment
                  </button>
                  <button className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
                    <Share2 className="h-3.5 w-3.5" />
                    Share
                  </button>
                </div>
              )}
              {selectedAccount?.platform === "instagram" && (
                <div className="px-4 py-3 flex items-center justify-between border-t">
                  <div className="flex items-center gap-3">
                    <button className="text-muted-foreground hover:text-foreground transition-colors">
                      <Heart className="h-5 w-5" />
                    </button>
                    <button className="text-muted-foreground hover:text-foreground transition-colors">
                      <MessageCircle className="h-5 w-5" />
                    </button>
                    <button className="text-muted-foreground hover:text-foreground transition-colors">
                      <Send className="h-5 w-5" />
                    </button>
                  </div>
                  <button className="text-muted-foreground hover:text-foreground transition-colors">
                    <Bookmark className="h-5 w-5" />
                  </button>
                </div>
              )}
              {selectedAccount?.platform === "tiktok" && (
                <div className="px-4 py-3 flex items-center gap-5 border-t">
                  <button className="flex flex-col items-center gap-0.5 text-muted-foreground hover:text-foreground transition-colors">
                    <Heart className="h-5 w-5" />
                    <span className="text-[10px]">Like</span>
                  </button>
                  <button className="flex flex-col items-center gap-0.5 text-muted-foreground hover:text-foreground transition-colors">
                    <MessageCircle className="h-5 w-5" />
                    <span className="text-[10px]">Comment</span>
                  </button>
                  <button className="flex flex-col items-center gap-0.5 text-muted-foreground hover:text-foreground transition-colors">
                    <Bookmark className="h-5 w-5" />
                    <span className="text-[10px]">Save</span>
                  </button>
                  <button className="flex flex-col items-center gap-0.5 text-muted-foreground hover:text-foreground transition-colors">
                    <Share2 className="h-5 w-5" />
                    <span className="text-[10px]">Share</span>
                  </button>
                </div>
              )}
              {selectedAccount?.platform === "whatsapp" && (
                <div className="px-4 py-3 border-t">
                  <div className="bg-muted rounded-2xl rounded-tl-none px-3 py-2 inline-block max-w-[80%]">
                    <p className="text-xs text-muted-foreground">
                      {content || "Your message will appear here..."}
                    </p>
                    <p className="text-[10px] text-muted-foreground/70 text-right mt-0.5">
                      {new Date().toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom fixed action bar */}
      <div className="shrink-0 border-t bg-card px-6 py-3 flex items-center justify-between gap-4">
        <button
          onClick={() => submitPost("draft")}
          disabled={isSubmitting || !content.trim() || !selectedAccountId || uploadingIndexes.size > 0}
          className="text-sm text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Save as draft
        </button>

        <div className="flex items-center gap-2">
          {/* Schedule for later */}
          <Popover open={scheduleOpen} onOpenChange={setScheduleOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" disabled={isSubmitting || !content.trim() || !selectedAccountId || uploadingIndexes.size > 0}>
                Schedule for later
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-80 p-4" align="end" side="top">
              <p className="text-sm font-semibold mb-3">Schedule date &amp; time</p>

              <MiniCalendar selected={scheduleDate} onSelect={setScheduleDate} />

              <div className="flex items-center gap-2 mt-4">
                <Select value={scheduleHour} onValueChange={setScheduleHour}>
                  <SelectTrigger className="h-8 text-xs flex-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {HOURS.map(h => (
                      <SelectItem key={h} value={h} className="text-xs">{h}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="text-muted-foreground text-sm">:</span>
                <Select value={scheduleMinute} onValueChange={setScheduleMinute}>
                  <SelectTrigger className="h-8 text-xs flex-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MINUTES.map(m => (
                      <SelectItem key={m} value={m} className="text-xs">{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={schedulePeriod} onValueChange={setSchedulePeriod}>
                  <SelectTrigger className="h-8 text-xs w-20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PERIODS.map(p => (
                      <SelectItem key={p} value={p} className="text-xs">{p}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {scheduleDate && (
                <p className="text-xs text-muted-foreground mt-2">
                  {scheduleDate.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                  {" "}at{" "}
                  {scheduleHour}:{scheduleMinute} {schedulePeriod}
                </p>
              )}

              <Button
                className="w-full mt-4"
                size="sm"
                disabled={!scheduleDate || isSubmitting}
                onClick={() => {
                  setScheduleOpen(false)
                  submitPost("schedule")
                }}
              >
                Done — Schedule post
              </Button>
            </PopoverContent>
          </Popover>

          {/* Post now */}
          <Button
            disabled={isSubmitting || !content.trim() || !selectedAccountId || uploadingIndexes.size > 0}
            onClick={() => submitPost("publish")}
          >
            Post now
            <ChevronDown className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
