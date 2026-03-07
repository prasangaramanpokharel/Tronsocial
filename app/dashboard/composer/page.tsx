"use client"

import { useState, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import {
  Calendar,
  Image as ImageIcon,
  Clock,
  X,
  Plus,
  HardDrive,
  Cloud,
  CheckCircle2,
  XCircle,
  Tag,
  ChevronDown,
  SmilePlus,
  Hash,
  Heart,
  MessageCircle,
  Share2,
  MoreHorizontal,
  ThumbsUp,
  Bookmark,
  Film,
  Upload,
  FileVideo,
} from "lucide-react"
import { Platform, MediaSource } from "@/types/social"
import { useAccounts } from "@/contexts/AccountsContext"
import { publishPost, uploadMedia } from "@/services/api/social-api"
import Link from "next/link"
import { PlatformIcon } from "@/components/icons/platform-icons"

const platformInfo = {
  facebook: { name: "Facebook", color: "bg-blue-500", textColor: "text-blue-600" },
  instagram: { name: "Instagram", color: "bg-pink-500", textColor: "text-pink-600" },
  tiktok: { name: "TikTok", color: "bg-black dark:bg-white", textColor: "text-black dark:text-white" },
  youtube: { name: "YouTube", color: "bg-red-600", textColor: "text-red-600" },
}

const EMOJIS = ["😀","😂","😍","🔥","👍","🎉","💯","✨","🙌","❤️","😎","🚀","💡","🌟","👀","😮","🤔","💪","🎯","📱"]

const ACCEPTED_TYPES = [
  "image/jpeg", "image/png", "image/gif", "image/webp",
  "video/mp4", "video/quicktime", "video/x-msvideo", "video/webm",
  "video/x-matroska", "video/mpeg", "video/3gpp",
]

const ACCEPTED_ATTR = "image/jpeg,image/png,image/gif,image/webp,video/mp4,video/quicktime,video/x-msvideo,video/webm,video/x-matroska,video/mpeg,video/3gpp,.jpg,.jpeg,.png,.gif,.webp,.mp4,.mov,.avi,.webm,.mkv,.mpeg,.3gp"

function isVideo(file: File) {
  return file.type.startsWith("video/") || /\.(mp4|mov|avi|webm|mkv|mpeg|3gp)$/i.test(file.name)
}

function isImage(file: File) {
  return file.type.startsWith("image/") || /\.(jpg|jpeg|png|gif|webp)$/i.test(file.name)
}

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default function ComposerPage() {
  const { accounts, updateAccount } = useAccounts()
  const [content, setContent] = useState("")
  const [selectedAccountId, setSelectedAccountId] = useState<string>("")
  const [mediaSource, setMediaSource] = useState<MediaSource>("local")
  const [mediaFiles, setMediaFiles] = useState<File[]>([])
  const [scheduledDate, setScheduledDate] = useState("")
  const [scheduledTime, setScheduledTime] = useState("")
  const [isPublishing, setIsPublishing] = useState(false)
  const [isScheduling, setIsScheduling] = useState(false)
  const [isSavingDraft, setIsSavingDraft] = useState(false)
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null)
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState("")
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dropZoneRef = useRef<HTMLDivElement>(null)
  const previewObjectUrls = useRef<Map<string, string>>(new Map())

  const getObjectUrl = useCallback((file: File) => {
    const key = `${file.name}_${file.size}_${file.lastModified}`
    if (!previewObjectUrls.current.has(key)) {
      previewObjectUrls.current.set(key, URL.createObjectURL(file))
    }
    return previewObjectUrls.current.get(key)!
  }, [])

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), 5000)
  }

  const resetForm = () => {
    previewObjectUrls.current.forEach((url) => URL.revokeObjectURL(url))
    previewObjectUrls.current.clear()
    setContent("")
    setSelectedAccountId("")
    setMediaFiles([])
    setScheduledDate("")
    setScheduledTime("")
    setTags([])
    setTagInput("")
    setScheduleOpen(false)
  }

  const addFiles = (incoming: File[]) => {
    const valid = incoming.filter((f) => {
      const ok = ACCEPTED_TYPES.includes(f.type) || isVideo(f) || isImage(f)
      if (!ok) showNotification("error", `"${f.name}" is not a supported file type`)
      return ok
    })
    if (valid.length === 0) return
    setMediaFiles((prev) => {
      const existing = new Set(prev.map((f) => `${f.name}_${f.size}`))
      return [...prev, ...valid.filter((f) => !existing.has(`${f.name}_${f.size}`))]
    })
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) addFiles(Array.from(e.target.files))
    e.target.value = ""
  }

  const handleRemoveMedia = (index: number) => {
    setMediaFiles((prev) => {
      const file = prev[index]
      const key = `${file.name}_${file.size}_${file.lastModified}`
      const url = previewObjectUrls.current.get(key)
      if (url) { URL.revokeObjectURL(url); previewObjectUrls.current.delete(key) }
      return prev.filter((_, i) => i !== index)
    })
  }

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation()
    setIsDragging(true)
  }
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation()
    setIsDragging(true)
  }
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation()
    if (dropZoneRef.current && !dropZoneRef.current.contains(e.relatedTarget as Node)) {
      setIsDragging(false)
    }
  }
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation()
    setIsDragging(false)
    const dropped = Array.from(e.dataTransfer.files)
    if (dropped.length > 0) addFiles(dropped)
  }

  const handleAddTag = () => {
    const trimmed = tagInput.trim()
    if (trimmed && !tags.includes(trimmed) && tags.length < 500) {
      setTags((prev) => [...prev, trimmed])
    }
    setTagInput("")
  }

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); handleAddTag() }
  }

  const handleRemoveTag = (tag: string) => setTags((prev) => prev.filter((t) => t !== tag))

  const insertEmoji = (emoji: string) => { setContent((prev) => prev + emoji); setEmojiOpen(false) }
  const insertHashtag = () => setContent((prev) => prev + " #")

  const buildTokenMaps = (ids: string[]) => {
    const accountTokens: Record<string, string> = {}
    const accountRefreshTokens: Record<string, string> = {}
    const accountTokenExpiries: Record<string, string> = {}
    for (const id of ids) {
      const acc = accounts.find((a) => a.accountId === id)
      if (acc?.accessToken) accountTokens[id] = acc.accessToken
      if (acc?.refreshToken) accountRefreshTokens[id] = acc.refreshToken
      if (acc?.tokenExpiresAt) accountTokenExpiries[id] = new Date(acc.tokenExpiresAt).toISOString()
    }
    return { accountTokens, accountRefreshTokens, accountTokenExpiries }
  }

  const persistRefreshedTokens = (results: any[]) => {
    for (const result of results) {
      if (result.newAccessToken) {
        updateAccount(result.accountId, {
          accessToken: result.newAccessToken,
          tokenExpiresAt: result.newTokenExpiresAt ? new Date(result.newTokenExpiresAt) : undefined,
        })
      }
    }
  }

  const uploadAllMedia = async () => {
    const urls: string[] = []
    for (const file of mediaFiles) {
      const { url } = await uploadMedia(file)
      urls.push(url)
    }
    return urls
  }

  const handleSchedule = async () => {
    if (!content || !selectedAccountId || !scheduledDate || !scheduledTime) return
    setIsScheduling(true); setScheduleOpen(false)
    try {
      const mediaUrls = await uploadAllMedia()
      const firstAccount = accounts.find((acc) => acc.accountId === selectedAccountId)!
      const scheduledAt = new Date(`${scheduledDate}T${scheduledTime}`)
      const ids = [selectedAccountId]
      const { accountTokens, accountRefreshTokens, accountTokenExpiries } = buildTokenMaps(ids)
      const results = await publishPost({
        accountIds: ids, accountTokens, accountRefreshTokens, accountTokenExpiries,
        platform: firstAccount.platform, content,
        tags: tags.length > 0 ? tags : undefined,
        mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
        mediaSource, scheduledAt, status: "scheduled",
        createdAt: new Date(), updatedAt: new Date(),
      })
      persistRefreshedTokens(results)
      const failed = results.filter((r) => r.status === "failed")
      const succeeded = results.filter((r) => r.status !== "failed")
      if (failed.length === 0) {
        showNotification("success", `Scheduled for ${scheduledDate} at ${scheduledTime}!`)
        resetForm()
      } else if (succeeded.length === 0) {
        showNotification("error", `Failed to schedule: ${failed[0]?.error || "Unknown error"}`)
      } else {
        showNotification("error", `Scheduled for ${succeeded.length} account(s), but ${failed.length} failed`)
      }
    } catch (error) {
      showNotification("error", error instanceof Error ? error.message : "Failed to schedule post")
    } finally { setIsScheduling(false) }
  }

  const handlePublishNow = async () => {
    if (!content || !selectedAccountId) return
    setIsPublishing(true)
    try {
      const mediaUrls = await uploadAllMedia()
      const firstAccount = accounts.find((acc) => acc.accountId === selectedAccountId)!
      const ids = [selectedAccountId]
      const { accountTokens, accountRefreshTokens, accountTokenExpiries } = buildTokenMaps(ids)
      const results = await publishPost({
        accountIds: ids, accountTokens, accountRefreshTokens, accountTokenExpiries,
        platform: firstAccount.platform, content,
        tags: tags.length > 0 ? tags : undefined,
        mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
        mediaSource, status: "published",
        createdAt: new Date(), updatedAt: new Date(),
      })
      persistRefreshedTokens(results)
      const failed = results.filter((r) => r.status === "failed")
      const succeeded = results.filter((r) => r.status !== "failed")
      if (failed.length === 0) {
        showNotification("success", "Published successfully!")
        resetForm()
      } else if (succeeded.length === 0) {
        showNotification("error", `Failed to publish: ${failed[0]?.error || "Unknown error"}`)
      } else {
        showNotification("error", `Published to ${succeeded.length} account(s), but ${failed.length} failed`)
      }
    } catch (error) {
      showNotification("error", error instanceof Error ? error.message : "Failed to publish post")
    } finally { setIsPublishing(false) }
  }

  const handleSaveDraft = async () => {
    if (!content || !selectedAccountId) return
    setIsSavingDraft(true)
    try {
      const firstAccount = accounts.find((acc) => acc.accountId === selectedAccountId)!
      const ids = [selectedAccountId]
      const { accountTokens, accountRefreshTokens, accountTokenExpiries } = buildTokenMaps(ids)
      const results = await publishPost({
        accountIds: ids, accountTokens, accountRefreshTokens, accountTokenExpiries,
        platform: firstAccount.platform, content,
        tags: tags.length > 0 ? tags : undefined,
        mediaUrls: [], mediaSource, status: "draft",
        createdAt: new Date(), updatedAt: new Date(),
      })
      persistRefreshedTokens(results)
      showNotification("success", "Saved as draft!")
      resetForm()
    } catch (error) {
      showNotification("error", error instanceof Error ? error.message : "Failed to save draft")
    } finally { setIsSavingDraft(false) }
  }

  const charCount = content.length
  const maxChars = 2200
  const hasConnectedAccounts = accounts.length > 0
  const selectedAccount = accounts.find((acc) => acc.accountId === selectedAccountId)
  const hasYouTubeSelected = selectedAccount?.platform === "youtube"
  const canPublish = content.trim().length > 0 && !!selectedAccountId
  const canSchedule = canPublish && scheduledDate !== "" && scheduledTime !== ""

  const firstImage = mediaFiles.find(isImage)
  const firstVideo = mediaFiles.find(isVideo)
  const previewImageUrl = firstImage ? getObjectUrl(firstImage) : null
  const previewVideoUrl = firstVideo ? getObjectUrl(firstVideo) : null

  const now = new Date()
  const timeLabel = `Today at ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
  const videoCount = mediaFiles.filter(isVideo).length
  const imageCount = mediaFiles.filter(isImage).length

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      {notification && (
        <div className={`flex items-center gap-3 px-6 py-3 text-sm shrink-0 ${
          notification.type === "success"
            ? "bg-green-500/10 text-green-700 dark:text-green-400 border-b border-green-500/20"
            : "bg-red-500/10 text-red-700 dark:text-red-400 border-b border-red-500/20"
        }`}>
          {notification.type === "success" ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <XCircle className="h-4 w-4 shrink-0" />}
          <span className="flex-1">{notification.message}</span>
          <button onClick={() => setNotification(null)}><X className="h-3.5 w-3.5 opacity-60 hover:opacity-100" /></button>
        </div>
      )}

      <div className="flex flex-1 min-h-0 divide-x divide-border">

        {/* LEFT PANEL */}
        <div className="flex flex-col flex-1 min-w-0">
          <div className="px-6 py-4 border-b shrink-0">
            <h1 className="text-lg font-semibold tracking-tight">Create a post</h1>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

            {/* Account selector */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Publish to</Label>
              {!hasConnectedAccounts ? (
                <div className="rounded-lg border-2 border-dashed border-border p-5 text-center">
                  <div className="flex justify-center gap-2 mb-3 opacity-40">
                    {["facebook", "instagram", "youtube", "tiktok"].map((p) => (
                      <PlatformIcon key={p} platform={p} size={22} />
                    ))}
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">No accounts connected yet</p>
                  <Link href="/dashboard/accounts">
                    <Button size="sm" variant="outline"><Plus className="mr-1.5 h-3.5 w-3.5" />Connect Account</Button>
                  </Link>
                </div>
              ) : (
                <Select value={selectedAccountId} onValueChange={setSelectedAccountId}>
                  <SelectTrigger className="h-10 text-sm">
                    <SelectValue placeholder="Select an account…">
                      {selectedAccount ? (
                        <div className="flex items-center gap-2">
                          <PlatformIcon platform={selectedAccount.platform} size={16} />
                          <span className="font-medium">{selectedAccount.displayName}</span>
                          <span className="text-muted-foreground">·</span>
                          <span className="text-muted-foreground text-xs capitalize">{selectedAccount.platform}</span>
                        </div>
                      ) : null}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {(["facebook", "instagram", "tiktok", "youtube"] as Platform[]).map((platform) => {
                      const group = accounts.filter((a) => a.platform === platform)
                      if (group.length === 0) return null
                      return (
                        <div key={platform}>
                          <div className="flex items-center gap-2 px-2 py-1.5">
                            <PlatformIcon platform={platform} size={13} />
                            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                              {platformInfo[platform].name}
                            </span>
                          </div>
                          {group.map((acc) => (
                            <SelectItem key={acc.accountId} value={acc.accountId}>
                              <div className="flex items-center gap-2">
                                <span className="font-medium">{acc.displayName}</span>
                                {acc.username && <span className="text-muted-foreground text-xs">@{acc.username}</span>}
                              </div>
                            </SelectItem>
                          ))}
                        </div>
                      )
                    })}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Post textarea + drag-drop zone */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Your post</Label>
              <div
                ref={dropZoneRef}
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`rounded-lg border bg-background transition-all focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-0 ${
                  isDragging ? "border-primary border-dashed bg-primary/5 ring-2 ring-primary ring-offset-0" : ""
                }`}
              >
                {isDragging && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center pointer-events-none rounded-lg">
                    <Upload className="h-8 w-8 text-primary mb-2" />
                    <p className="text-sm font-medium text-primary">Drop files to attach</p>
                  </div>
                )}

                <Textarea
                  placeholder="What's on your mind? Write something engaging…"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="min-h-[160px] resize-none border-0 shadow-none focus-visible:ring-0 text-sm rounded-none rounded-t-lg bg-transparent"
                />

                {/* Media previews */}
                {mediaFiles.length > 0 && (
                  <div className="px-3 pb-2">
                    <div className="flex gap-2 flex-wrap">
                      {mediaFiles.map((file, index) => (
                        <div key={index} className="relative group shrink-0">
                          {isImage(file) ? (
                            <div className="w-20 h-20 rounded-md overflow-hidden border bg-muted">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={getObjectUrl(file)} alt={file.name} className="w-full h-full object-cover" />
                            </div>
                          ) : isVideo(file) ? (
                            <div className="w-20 h-20 rounded-md overflow-hidden border bg-black relative">
                              <video
                                src={getObjectUrl(file)}
                                className="w-full h-full object-cover opacity-80"
                                muted
                                preload="metadata"
                              />
                              <div className="absolute inset-0 flex items-center justify-center">
                                <Film className="h-6 w-6 text-white drop-shadow" />
                              </div>
                            </div>
                          ) : (
                            <div className="w-20 h-20 rounded-md border bg-muted flex items-center justify-center">
                              <FileVideo className="h-6 w-6 text-muted-foreground" />
                            </div>
                          )}
                          <div className="absolute bottom-0 left-0 right-0 bg-black/60 rounded-b-md px-1 py-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                            <p className="text-[9px] text-white truncate">{formatBytes(file.size)}</p>
                          </div>
                          <button
                            onClick={() => handleRemoveMedia(index)}
                            className="absolute -top-1.5 -right-1.5 p-0.5 bg-destructive text-destructive-foreground rounded-full opacity-0 group-hover:opacity-100 transition-opacity shadow-sm z-10"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}

                      {/* Add more button */}
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-20 h-20 rounded-md border-2 border-dashed border-border hover:border-primary/60 hover:bg-accent/50 flex flex-col items-center justify-center gap-1 transition-colors shrink-0"
                      >
                        <Plus className="h-5 w-5 text-muted-foreground" />
                        <span className="text-[10px] text-muted-foreground">Add</span>
                      </button>
                    </div>

                    {/* Summary line */}
                    <p className="text-[11px] text-muted-foreground mt-2">
                      {imageCount > 0 && `${imageCount} image${imageCount > 1 ? "s" : ""}`}
                      {imageCount > 0 && videoCount > 0 && " · "}
                      {videoCount > 0 && `${videoCount} video${videoCount > 1 ? "s" : ""}`}
                      {" attached"}
                    </p>
                  </div>
                )}

                {/* Drag hint when no files */}
                {mediaFiles.length === 0 && (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="mx-3 mb-2 rounded-md border-2 border-dashed border-border/60 hover:border-primary/40 hover:bg-accent/30 transition-colors cursor-pointer py-4 flex flex-col items-center gap-1.5"
                  >
                    <Upload className="h-5 w-5 text-muted-foreground/60" />
                    <p className="text-xs text-muted-foreground">Drag & drop or click to add photos/videos</p>
                    <p className="text-[10px] text-muted-foreground/60">JPG, PNG, GIF, WebP, MP4, MOV, AVI, WebM, MKV</p>
                  </div>
                )}

                {/* Toolbar */}
                <div className="flex items-center justify-between px-3 py-2 border-t">
                  <div className="flex items-center gap-0.5">
                    <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
                      <PopoverTrigger asChild>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground" title="Insert emoji">
                          <SmilePlus className="h-4 w-4" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-64 p-2" align="start">
                        <div className="grid grid-cols-10 gap-0.5">
                          {EMOJIS.map((emoji) => (
                            <button
                              key={emoji}
                              onClick={() => insertEmoji(emoji)}
                              className="text-lg h-7 w-7 flex items-center justify-center rounded hover:bg-accent transition-colors"
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      </PopoverContent>
                    </Popover>

                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground" title="Insert hashtag" onClick={insertHashtag}>
                      <Hash className="h-4 w-4" />
                    </Button>

                    <Button
                      variant="ghost" size="sm"
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                      title="Attach media"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <ImageIcon className="h-4 w-4" />
                    </Button>

                    <Select value={mediaSource} onValueChange={(v) => setMediaSource(v as MediaSource)}>
                      <SelectTrigger className="h-8 w-8 border-0 shadow-none p-0 text-muted-foreground hover:text-foreground [&>svg]:hidden focus:ring-0" title="Media source">
                        <Cloud className="h-4 w-4" />
                      </SelectTrigger>
                      <SelectContent align="start">
                        <SelectItem value="local">
                          <div className="flex items-center gap-2 text-xs"><HardDrive className="h-3.5 w-3.5" />Local Upload</div>
                        </SelectItem>
                        <SelectItem value="google-drive">
                          <div className="flex items-center gap-2 text-xs"><Cloud className="h-3.5 w-3.5" />Google Drive</div>
                        </SelectItem>
                        <SelectItem value="dropbox">
                          <div className="flex items-center gap-2 text-xs"><Cloud className="h-3.5 w-3.5" />Dropbox</div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <span className={`text-xs tabular-nums ${charCount > maxChars ? "text-destructive font-medium" : "text-muted-foreground"}`}>
                    {charCount} / {maxChars}
                  </span>
                </div>
              </div>

              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={ACCEPTED_ATTR}
                onChange={handleFileInput}
                className="hidden"
              />
            </div>

            {/* YouTube tags */}
            {hasYouTubeSelected && (
              <div className="rounded-lg border border-red-500/20 bg-red-500/5 p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <PlatformIcon platform="youtube" size={15} />
                  <span className="text-sm font-semibold text-red-600 dark:text-red-400">YouTube Options</span>
                </div>
                <div>
                  <Label className="text-xs font-medium flex items-center gap-1 mb-2"><Tag className="h-3 w-3" />Tags</Label>
                  <div className="flex gap-2">
                    <Input
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={handleTagKeyDown}
                      onBlur={handleAddTag}
                      placeholder="Add a tag and press Enter"
                      className="flex-1 h-8 text-sm"
                    />
                    <Button type="button" variant="outline" size="sm" className="h-8" onClick={handleAddTag}>Add</Button>
                  </div>
                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {tags.map((tag) => (
                        <Badge key={tag} variant="secondary" className="flex items-center gap-1 pr-1 text-xs">
                          {tag}
                          <button onClick={() => handleRemoveTag(tag)} className="ml-0.5 rounded-full hover:bg-muted">
                            <X className="h-2.5 w-2.5" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground mt-1.5">Up to 500 characters total. Separate with Enter or comma.</p>
                </div>
                <p className="text-xs text-muted-foreground">YouTube requires a video file. Use the media area above to attach one.</p>
              </div>
            )}
          </div>

          {/* BOTTOM BAR */}
          <div className="shrink-0 border-t bg-background px-6 py-3 flex items-center justify-between gap-3">
            <button
              onClick={handleSaveDraft}
              disabled={isSavingDraft || !canPublish}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40 disabled:pointer-events-none underline-offset-2 hover:underline"
            >
              {isSavingDraft ? "Saving…" : "Save as draft"}
            </button>

            <div className="flex items-center gap-2">
              <Popover open={scheduleOpen} onOpenChange={setScheduleOpen}>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1.5 h-9" disabled={!canPublish || isPublishing || isScheduling}>
                    <Calendar className="h-3.5 w-3.5" />
                    {scheduledDate && scheduledTime ? `${scheduledDate} ${scheduledTime}` : "Schedule for later"}
                    <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-72 p-4" align="end" side="top">
                  <p className="text-sm font-semibold mb-3">Schedule post</p>
                  <div className="space-y-3">
                    <div>
                      <Label className="text-xs font-medium mb-1.5 block">Date</Label>
                      <div className="relative">
                        <Calendar className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                        <Input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} className="pl-8 h-9 text-sm" />
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs font-medium mb-1.5 block">Time</Label>
                      <div className="relative">
                        <Clock className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                        <Input type="time" value={scheduledTime} onChange={(e) => setScheduledTime(e.target.value)} className="pl-8 h-9 text-sm" />
                      </div>
                    </div>
                    <Button onClick={handleSchedule} disabled={isScheduling || isPublishing || !canSchedule} className="w-full gap-2" size="sm">
                      <Calendar className="h-3.5 w-3.5" />
                      {isScheduling ? "Scheduling…" : "Confirm Schedule"}
                    </Button>
                  </div>
                </PopoverContent>
              </Popover>

              <Button
                onClick={handlePublishNow}
                disabled={isPublishing || isScheduling || !canPublish}
                size="sm"
                className="h-9 px-5 gap-2 bg-foreground text-background hover:bg-foreground/90 dark:bg-foreground dark:text-background"
              >
                {isPublishing ? "Posting…" : "Post now"}
              </Button>
            </div>
          </div>
        </div>

        {/* RIGHT PANEL — Preview */}
        <div className="w-[380px] shrink-0 flex flex-col bg-muted/20">
          <div className="px-6 py-4 border-b shrink-0">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Preview</h2>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col items-center">
            {!selectedAccount ? (
              <div className="flex flex-col items-center justify-center flex-1 text-center px-4">
                <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
                  <ImageIcon className="h-5 w-5 text-muted-foreground" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">Select an account</p>
                <p className="text-xs text-muted-foreground/70 mt-1">Your post preview will appear here</p>
              </div>
            ) : (
              <div className="w-full max-w-[320px]">
                <div className="flex items-center gap-2 mb-3">
                  <PlatformIcon platform={selectedAccount.platform} size={15} />
                  <span className="text-xs font-semibold text-muted-foreground capitalize">{selectedAccount.platform} Preview</span>
                </div>

                <div className="rounded-xl border bg-background shadow-sm overflow-hidden">
                  <div className="flex items-start gap-2.5 p-3.5">
                    {selectedAccount.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={selectedAccount.avatarUrl} alt={selectedAccount.displayName ?? ""} className="w-9 h-9 rounded-full shrink-0 object-cover" />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary/40 to-primary/80 shrink-0 flex items-center justify-center text-xs font-bold text-primary-foreground">
                        {selectedAccount.displayName?.[0]?.toUpperCase() ?? "?"}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold leading-tight">{selectedAccount.displayName}</p>
                      <p className="text-xs text-muted-foreground">{timeLabel}</p>
                    </div>
                    <MoreHorizontal className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                  </div>

                  <div className="px-3.5 pb-3">
                    <p className="text-sm leading-relaxed whitespace-pre-wrap break-words text-foreground">
                      {content || <span className="text-muted-foreground/50 italic">Your post content will appear here…</span>}
                    </p>
                  </div>

                  {/* Media preview in card */}
                  {previewVideoUrl ? (
                    <div className="aspect-video w-full bg-black overflow-hidden relative">
                      <video src={previewVideoUrl} className="w-full h-full object-contain" muted controls preload="metadata" />
                      {mediaFiles.length > 1 && (
                        <div className="absolute top-2 right-2 bg-black/70 text-white text-[10px] font-medium px-1.5 py-0.5 rounded-full">
                          +{mediaFiles.length - 1} more
                        </div>
                      )}
                    </div>
                  ) : previewImageUrl ? (
                    <div className="aspect-video w-full bg-muted overflow-hidden relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={previewImageUrl} alt="Media preview" className="w-full h-full object-cover" />
                      {mediaFiles.length > 1 && (
                        <div className="absolute top-2 right-2 bg-black/70 text-white text-[10px] font-medium px-1.5 py-0.5 rounded-full">
                          +{mediaFiles.length - 1} more
                        </div>
                      )}
                    </div>
                  ) : null}

                  <div className="px-3.5 py-2.5 border-t">
                    {selectedAccount.platform === "facebook" && (
                      <div className="flex items-center justify-around text-muted-foreground">
                        <button className="flex items-center gap-1.5 text-xs hover:text-blue-600 transition-colors py-1 px-2 rounded hover:bg-blue-50 dark:hover:bg-blue-950">
                          <ThumbsUp className="h-3.5 w-3.5" /> Like
                        </button>
                        <button className="flex items-center gap-1.5 text-xs hover:text-foreground transition-colors py-1 px-2 rounded hover:bg-accent">
                          <MessageCircle className="h-3.5 w-3.5" /> Comment
                        </button>
                        <button className="flex items-center gap-1.5 text-xs hover:text-foreground transition-colors py-1 px-2 rounded hover:bg-accent">
                          <Share2 className="h-3.5 w-3.5" /> Share
                        </button>
                      </div>
                    )}
                    {selectedAccount.platform === "instagram" && (
                      <div className="flex items-center gap-3 text-muted-foreground">
                        <Heart className="h-4 w-4 hover:text-pink-500 cursor-pointer transition-colors" />
                        <MessageCircle className="h-4 w-4 hover:text-foreground cursor-pointer transition-colors" />
                        <Share2 className="h-4 w-4 hover:text-foreground cursor-pointer transition-colors" />
                        <Bookmark className="h-4 w-4 hover:text-foreground cursor-pointer transition-colors ml-auto" />
                      </div>
                    )}
                    {selectedAccount.platform === "tiktok" && (
                      <div className="flex items-center gap-3 text-muted-foreground">
                        <Heart className="h-4 w-4 hover:text-pink-500 cursor-pointer transition-colors" />
                        <MessageCircle className="h-4 w-4 hover:text-foreground cursor-pointer transition-colors" />
                        <Bookmark className="h-4 w-4 hover:text-foreground cursor-pointer transition-colors" />
                        <Share2 className="h-4 w-4 hover:text-foreground cursor-pointer transition-colors" />
                      </div>
                    )}
                    {selectedAccount.platform === "youtube" && (
                      <div className="flex items-center gap-3 text-muted-foreground">
                        <ThumbsUp className="h-4 w-4 hover:text-red-600 cursor-pointer transition-colors" />
                        <MessageCircle className="h-4 w-4 hover:text-foreground cursor-pointer transition-colors" />
                        <Share2 className="h-4 w-4 hover:text-foreground cursor-pointer transition-colors" />
                      </div>
                    )}
                  </div>
                </div>

                {hasYouTubeSelected && tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {tags.map((tag) => <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>)}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
