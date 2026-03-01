"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calendar, Image as ImageIcon, Send, Clock, X, Plus, HardDrive, Cloud, CheckCircle2, XCircle, Tag } from "lucide-react"
import { Platform, MediaSource } from "@/types/social"
import { useAccounts } from "@/contexts/AccountsContext"
import { publishPost, uploadMedia } from "@/services/api/social-api"
import Link from "next/link"

const platformInfo = {
  facebook: { name: "Facebook", color: "bg-blue-500" },
  instagram: { name: "Instagram", color: "bg-pink-500" },
  tiktok: { name: "TikTok", color: "bg-black dark:bg-white" },
  youtube: { name: "YouTube", color: "bg-red-600" },
}

export default function ComposerPage() {
  const { accounts, updateAccount } = useAccounts()
  const [content, setContent] = useState("")
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([])
  const [mediaSource, setMediaSource] = useState<MediaSource>("local")
  const [mediaFiles, setMediaFiles] = useState<File[]>([])
  const [scheduledDate, setScheduledDate] = useState("")
  const [scheduledTime, setScheduledTime] = useState("")
  const [isPublishing, setIsPublishing] = useState(false)
  const [isScheduling, setIsScheduling] = useState(false)
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null)
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState("")

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), 5000)
  }

  const resetForm = () => {
    setContent("")
    setSelectedAccountIds([])
    setMediaFiles([])
    setScheduledDate("")
    setScheduledTime("")
    setTags([])
    setTagInput("")
  }

  const handleAccountToggle = (accountId: string) => {
    setSelectedAccountIds(prev =>
      prev.includes(accountId)
        ? prev.filter(id => id !== accountId)
        : [...prev, accountId]
    )
  }

  const handleSelectAllPlatform = (platform: Platform) => {
    const platformAccounts = accounts.filter(acc => acc.platform === platform)
    const platformAccountIds = platformAccounts.map(acc => acc.accountId)
    const allSelected = platformAccountIds.every(id => selectedAccountIds.includes(id))
    
    if (allSelected) {
      setSelectedAccountIds(prev => prev.filter(id => !platformAccountIds.includes(id)))
    } else {
      setSelectedAccountIds(prev => [...new Set([...prev, ...platformAccountIds])])
    }
  }

  const handleMediaUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setMediaFiles(prev => [...prev, ...Array.from(e.target.files!)])
    }
  }

  const handleRemoveMedia = (index: number) => {
    setMediaFiles(prev => prev.filter((_, i) => i !== index))
  }

  const handleAddTag = () => {
    const trimmed = tagInput.trim()
    if (trimmed && !tags.includes(trimmed) && tags.length < 500) {
      setTags(prev => [...prev, trimmed])
    }
    setTagInput("")
  }

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault()
      handleAddTag()
    }
  }

  const handleRemoveTag = (tag: string) => {
    setTags(prev => prev.filter(t => t !== tag))
  }

  const handleSchedule = async () => {
    if (!content || selectedAccountIds.length === 0 || !scheduledDate || !scheduledTime) return
    setIsScheduling(true)
    try {
      // Upload any local media files first
      const mediaUrls: string[] = []
      for (const file of mediaFiles) {
        const { url } = await uploadMedia(file)
        mediaUrls.push(url)
      }

      const firstAccount = accounts.find(acc => selectedAccountIds.includes(acc.accountId))!
      const scheduledAt = new Date(`${scheduledDate}T${scheduledTime}`)

      // Build token maps so the server-side route can use (and refresh) real OAuth tokens
      const accountTokens: Record<string, string> = {}
      const accountRefreshTokens: Record<string, string> = {}
      const accountTokenExpiries: Record<string, string> = {}
      for (const id of selectedAccountIds) {
        const acc = accounts.find(a => a.accountId === id)
        if (acc?.accessToken) accountTokens[id] = acc.accessToken
        if (acc?.refreshToken) accountRefreshTokens[id] = acc.refreshToken
        if (acc?.tokenExpiresAt) accountTokenExpiries[id] = new Date(acc.tokenExpiresAt).toISOString()
      }

      const results = await publishPost({
        accountIds: selectedAccountIds,
        accountTokens,
        accountRefreshTokens,
        accountTokenExpiries,
        platform: firstAccount.platform,
        content,
        tags: tags.length > 0 ? tags : undefined,
        mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
        mediaSource,
        scheduledAt,
        status: "scheduled",
        createdAt: new Date(),
        updatedAt: new Date(),
      })

      // Persist any refreshed tokens back to localStorage
      for (const result of results) {
        if (result.newAccessToken) {
          updateAccount(result.accountId, {
            accessToken: result.newAccessToken,
            tokenExpiresAt: result.newTokenExpiresAt ? new Date(result.newTokenExpiresAt) : undefined,
          })
        }
      }

      const failed = results.filter(r => r.status === "failed")
      const succeeded = results.filter(r => r.status !== "failed")

      if (failed.length === 0) {
        showNotification("success", `Scheduled for ${scheduledDate} at ${scheduledTime} across ${succeeded.length} account${succeeded.length > 1 ? "s" : ""}!`)
        resetForm()
      } else if (succeeded.length === 0) {
        showNotification("error", `Failed to schedule: ${failed[0]?.error || "Unknown error"}`)
      } else {
        showNotification("error", `Scheduled for ${succeeded.length} account${succeeded.length !== 1 ? "s" : ""}, but ${failed.length} failed: ${failed[0]?.error || "Unknown error"}`)
      }
    } catch (error) {
      showNotification("error", error instanceof Error ? error.message : "Failed to schedule post")
    } finally {
      setIsScheduling(false)
    }
  }

  const handlePublishNow = async () => {
    if (!content || selectedAccountIds.length === 0) return
    setIsPublishing(true)
    try {
      // Upload any local media files first
      const mediaUrls: string[] = []
      for (const file of mediaFiles) {
        const { url } = await uploadMedia(file)
        mediaUrls.push(url)
      }

      const firstAccount = accounts.find(acc => selectedAccountIds.includes(acc.accountId))!

      // Build token maps so the server-side route can use (and refresh) real OAuth tokens
      const accountTokens: Record<string, string> = {}
      const accountRefreshTokens: Record<string, string> = {}
      const accountTokenExpiries: Record<string, string> = {}
      for (const id of selectedAccountIds) {
        const acc = accounts.find(a => a.accountId === id)
        if (acc?.accessToken) accountTokens[id] = acc.accessToken
        if (acc?.refreshToken) accountRefreshTokens[id] = acc.refreshToken
        if (acc?.tokenExpiresAt) accountTokenExpiries[id] = new Date(acc.tokenExpiresAt).toISOString()
      }

      const results = await publishPost({
        accountIds: selectedAccountIds,
        accountTokens,
        accountRefreshTokens,
        accountTokenExpiries,
        platform: firstAccount.platform,
        content,
        tags: tags.length > 0 ? tags : undefined,
        mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
        mediaSource,
        status: "published",
        createdAt: new Date(),
        updatedAt: new Date(),
      })

      // Persist any refreshed tokens back to localStorage
      for (const result of results) {
        if (result.newAccessToken) {
          updateAccount(result.accountId, {
            accessToken: result.newAccessToken,
            tokenExpiresAt: result.newTokenExpiresAt ? new Date(result.newTokenExpiresAt) : undefined,
          })
        }
      }

      const failed = results.filter(r => r.status === "failed")
      const succeeded = results.filter(r => r.status !== "failed")

      if (failed.length === 0) {
        showNotification("success", `Published to ${succeeded.length} account${succeeded.length > 1 ? "s" : ""} successfully!`)
        resetForm()
      } else if (succeeded.length === 0) {
        showNotification("error", `Failed to publish: ${failed[0]?.error || "Unknown error"}`)
      } else {
        showNotification("error", `Published to ${succeeded.length} account${succeeded.length !== 1 ? "s" : ""}, but ${failed.length} failed: ${failed[0]?.error || "Unknown error"}`)
      }
    } catch (error) {
      showNotification("error", error instanceof Error ? error.message : "Failed to publish post")
    } finally {
      setIsPublishing(false)
    }
  }

  const charCount = content.length
  const maxChars = 2200 // General limit

  const groupedAccounts = Object.entries(platformInfo).map(([platform, info]) => ({
    platform: platform as Platform,
    info,
    accounts: accounts.filter(acc => acc.platform === platform),
  })).filter(group => group.accounts.length > 0)

  const hasConnectedAccounts = accounts.length > 0

  // Show YouTube-specific fields when at least one YouTube account is selected
  const hasYouTubeSelected = selectedAccountIds.some(id =>
    accounts.find(a => a.accountId === id)?.platform === "youtube"
  )

  return (
    <div className="space-y-6">
      {notification && (
        <div className={`flex items-center gap-3 rounded-lg p-4 text-sm ${
          notification.type === "success"
            ? "bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/20"
            : "bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/20"
        }`}>
          {notification.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0" />
          )}
          {notification.message}
        </div>
      )}

      <div>
        <h1 className="text-3xl font-bold">Create Post</h1>
        <p className="text-muted-foreground mt-1">
          Compose and schedule posts across multiple platforms
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Composer */}
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Post Content</CardTitle>
              <CardDescription>
                Write your post content and select target platforms
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Account Selection */}
              <div>
                <label className="text-sm font-medium mb-2 block">
                  Select Accounts
                </label>
                
                {!hasConnectedAccounts ? (
                  <div className="rounded-lg border border-dashed border-border p-6 text-center">
                    <p className="text-sm text-muted-foreground mb-3">
                      No accounts connected yet
                    </p>
                    <Link href="/dashboard/accounts">
                      <Button size="sm">
                        <Plus className="mr-2 h-4 w-4" />
                        Connect Account
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {groupedAccounts.map(({ platform, info, accounts: platformAccounts }) => {
                      const platformAccountIds = platformAccounts.map(acc => acc.accountId)
                      const allSelected = platformAccountIds.every(id => selectedAccountIds.includes(id))
                      const someSelected = platformAccountIds.some(id => selectedAccountIds.includes(id))
                      
                      return (
                        <div key={platform} className="rounded-lg border p-4">
                          <div className="flex items-center gap-3 mb-3">
                            <div className={`h-5 w-5 rounded ${info.color}`} />
                            <span className="font-medium">{info.name}</span>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleSelectAllPlatform(platform)}
                              className="ml-auto h-7 text-xs"
                            >
                              {allSelected ? "Deselect All" : "Select All"}
                            </Button>
                          </div>
                          
                          <div className="space-y-2">
                            {platformAccounts.map(account => (
                              <div key={account.accountId} className="flex items-center gap-3 p-2 rounded hover:bg-accent">
                                <Checkbox
                                  id={account.accountId}
                                  checked={selectedAccountIds.includes(account.accountId)}
                                  onCheckedChange={() => handleAccountToggle(account.accountId)}
                                />
                                <Label
                                  htmlFor={account.accountId}
                                  className="flex-1 cursor-pointer"
                                >
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <p className="text-sm font-medium">{account.displayName}</p>
                                      <p className="text-xs text-muted-foreground">{account.username}</p>
                                    </div>
                                    <Badge variant="outline" className="text-xs">
                                      {(account.followersCount / 1000).toFixed(1)}K
                                    </Badge>
                                  </div>
                                </Label>
                              </div>
                            ))}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Content Input */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium">
                    Post Content
                  </label>
                  <span className={`text-xs ${charCount > maxChars ? 'text-destructive' : 'text-muted-foreground'}`}>
                    {charCount} / {maxChars}
                  </span>
                </div>
                <Textarea
                  placeholder="What's on your mind?"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="min-h-[200px] resize-none"
                />
              </div>

              {/* YouTube-specific fields */}
              {hasYouTubeSelected && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/5 p-4 space-y-4">
                  <p className="text-sm font-medium text-red-600 dark:text-red-400 flex items-center gap-2">
                    <span className="inline-block h-3 w-3 rounded bg-red-600" />
                    YouTube Video Options
                  </p>

                  {/* Tags input */}
                  <div>
                    <label className="text-sm font-medium mb-2 block flex items-center gap-1">
                      <Tag className="h-3.5 w-3.5" />
                      Tags
                    </label>
                    <div className="flex gap-2">
                      <Input
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={handleTagKeyDown}
                        onBlur={handleAddTag}
                        placeholder="Add a tag and press Enter"
                        className="flex-1"
                      />
                      <Button type="button" variant="outline" size="sm" onClick={handleAddTag}>
                        Add
                      </Button>
                    </div>
                    {tags.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-2">
                        {tags.map(tag => (
                          <Badge key={tag} variant="secondary" className="flex items-center gap-1 pr-1">
                            {tag}
                            <button
                              onClick={() => handleRemoveTag(tag)}
                              aria-label={`Remove tag ${tag}`}
                              className="ml-1 rounded-full hover:bg-muted"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </Badge>
                        ))}
                      </div>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">
                      YouTube allows up to 500 characters of tags. Separate with Enter or comma.
                    </p>
                  </div>

                  {/* Video requirement hint */}
                  <p className="text-xs text-muted-foreground">
                    YouTube requires a video file. Please attach a video below before publishing.
                  </p>
                </div>
              )}

              {/* Media Upload */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium">
                    Media
                  </label>
                  <Select value={mediaSource} onValueChange={(value) => setMediaSource(value as MediaSource)}>
                    <SelectTrigger className="w-[180px] h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="local">
                        <div className="flex items-center gap-2">
                          <HardDrive className="h-4 w-4" />
                          <span>Local Upload</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="google-drive">
                        <div className="flex items-center gap-2">
                          <Cloud className="h-4 w-4" />
                          <span>Google Drive</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="dropbox">
                        <div className="flex items-center gap-2">
                          <Cloud className="h-4 w-4" />
                          <span>Dropbox</span>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="grid gap-4">
                  {mediaFiles.length > 0 && (
                    <div className="grid grid-cols-4 gap-2">
                      {mediaFiles.map((file, index) => (
                        <div key={index} className="relative group">
                          <div className="aspect-square rounded-lg bg-muted flex items-center justify-center overflow-hidden">
                            {file.type.startsWith('image/') ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={URL.createObjectURL(file)}
                                alt={file.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ImageIcon className="h-8 w-8 text-muted-foreground" />
                            )}
                          </div>
                          <button
                            onClick={() => handleRemoveMedia(index)}
                            aria-label="Remove media"
                            className="absolute top-1 right-1 p-1 bg-destructive text-destructive-foreground rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  {mediaSource === "local" ? (
                    <label>
                      <input
                        type="file"
                        multiple
                        accept="image/*,video/*"
                        onChange={handleMediaUpload}
                        className="hidden"
                      />
                      <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-border p-8 cursor-pointer hover:border-primary transition-colors">
                        <ImageIcon className="h-5 w-5 text-muted-foreground" />
                        <span className="text-sm text-muted-foreground">
                          Click to upload media from your device
                        </span>
                      </div>
                    </label>
                  ) : (
                    <div className="rounded-lg border border-dashed border-border p-8 text-center">
                      <Cloud className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground mb-3">
                        Browse {mediaSource === "google-drive" ? "Google Drive" : "Dropbox"} files
                      </p>
                      <Button size="sm" variant="outline">
                        <Cloud className="mr-2 h-4 w-4" />
                        Connect & Browse
                      </Button>
                      <p className="text-xs text-muted-foreground mt-3">
                        Coming soon: Direct cloud storage integration
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Schedule */}
          <Card>
            <CardHeader>
              <CardTitle>Schedule</CardTitle>
              <CardDescription>
                When should this post be published?
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium mb-2 block">
                  Date
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">
                  Time
                </label>
                <div className="relative">
                  <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>

              <div className="pt-4 space-y-2">
                <Button
                  onClick={handleSchedule}
                  disabled={isScheduling || isPublishing || !content || selectedAccountIds.length === 0 || !scheduledDate || !scheduledTime}
                  className="w-full"
                  variant="outline"
                >
                  <Calendar className="mr-2 h-4 w-4" />
                  {isScheduling ? "Scheduling…" : "Schedule Post"}
                </Button>
                
                <Button
                  onClick={handlePublishNow}
                  disabled={isPublishing || isScheduling || !content || selectedAccountIds.length === 0}
                  className="w-full"
                >
                  <Send className="mr-2 h-4 w-4" />
                  {isPublishing ? "Publishing…" : "Publish Now"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Preview */}
          <Card>
            <CardHeader>
              <CardTitle>Preview</CardTitle>
              <CardDescription>
                How your post will appear
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {selectedAccountIds.length > 0 ? (
                  selectedAccountIds.map(accountId => {
                    const account = accounts.find(acc => acc.accountId === accountId)!
                    const info = platformInfo[account.platform]
                    
                    return (
                      <div key={accountId} className="rounded-lg border p-3">
                        <div className="flex items-center gap-2 mb-2">
                          <div className={`h-3 w-3 rounded ${info.color}`} />
                          <span className="text-xs font-medium">{account.displayName}</span>
                          <Badge variant="secondary" className="text-xs ml-auto">
                            {info.name}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground line-clamp-3">
                          {content || "Your post content will appear here..."}
                        </p>
                        {mediaFiles.length > 0 && (
                          <Badge variant="secondary" className="mt-2">
                            {mediaFiles.length} media file{mediaFiles.length > 1 ? 's' : ''}
                          </Badge>
                        )}
                      </div>
                    )
                  })
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Select accounts to see preview
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
