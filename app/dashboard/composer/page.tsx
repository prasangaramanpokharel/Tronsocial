"use client"

import { useState, useCallback, useRef, useEffect } from "react"
import Link from "next/link"
import { CheckCircle2, XCircle, X } from "lucide-react"
import { useAccounts } from "@/contexts/accountsContext"
import { usePlan } from "@/hooks/plan/plan"
import { publishPost, uploadMediaWithProgress } from "@/services/api/socialApi"
import { UpgradeModal } from "@/components/billing/UpgradeModal"
import { PlanBanner } from "@/components/composer/PlanBanner"
import { AccountSelector } from "@/components/composer/AccountSelector"
import { PlatformCaptionToggle, PlatformCaptionTabs } from "@/components/composer/PlatformCaptionTabs"
import { PostEditor } from "@/components/composer/PostEditor"
import { YouTubeOptions } from "@/components/composer/YouTubeOptions"
import { PostOptions } from "@/components/composer/PostOptions"
import { InstagramOptions } from "@/components/composer/InstagramOptions"
import type { InstagramLocation, InstagramProduct, InstagramMention } from "@/components/composer/InstagramOptions"
import { BottomBar } from "@/components/composer/BottomBar"
import { PreviewPanel } from "@/components/composer/PreviewPanel"
import {
  ACCEPTED_TYPES, PLATFORM_CHAR_LIMITS,
  isVideo, isImage, formatBytes,
  MAX_FILE_SIZE_BYTES, MAX_IMAGE_SIZE_BYTES
} from "@/components/composer/types"
import type { Platform, MediaSource, PostStatus } from "@/types/social"

export default function ComposerPage() {
  const { accounts } = useAccounts()
  const { plan, usage, hasFeature, isLoading: planLoading, refresh: refreshPlan } = usePlan()

  const [content, setContent] = useState("")
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([])
  const [mediaSource, setMediaSource] = useState<MediaSource>("local")
  const [mediaFiles, setMediaFiles] = useState<File[]>([])
  const [scheduledDate, setScheduledDate] = useState("")
  const [scheduledTime, setScheduledTime] = useState("")
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState("")

  const [isPublishing, setIsPublishing] = useState(false)
  const [isScheduling, setIsScheduling] = useState(false)
  const [isSavingDraft, setIsSavingDraft] = useState(false)
  const [publishProgress, setPublishProgress] = useState(0)
  const [publishStep, setPublishStep] = useState<"idle" | "uploading" | "publishing" | "done">("idle")
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null)
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [emojiOpen, setEmojiOpen] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [upgradeOpen, setUpgradeOpen] = useState(false)
  const [upgradeTrigger, setUpgradeTrigger] = useState<string | undefined>(undefined)

  const [perPlatformMode, setPerPlatformMode] = useState(false)
  const [activePlatformTab, setActivePlatformTab] = useState<Platform | null>(null)
  const [platformCaptions, setPlatformCaptions] = useState<Partial<Record<Platform, string>>>({})

  const [isRecurring, setIsRecurring] = useState(false)
  const [recurringFrequency, setRecurringFrequency] = useState<"daily" | "weekly" | "monthly">("weekly")
  const [recurringEndDate, setRecurringEndDate] = useState("")
  const [isEvergreen, setIsEvergreen] = useState(false)

  // Instagram-specific state
  const [instagramLocation, setInstagramLocation] = useState<InstagramLocation | undefined>(undefined)
  const [instagramProducts, setInstagramProducts] = useState<InstagramProduct[]>([])
  const [instagramMentions, setInstagramMentions] = useState<InstagramMention[]>([])
  const [instagramAltText, setInstagramAltText] = useState("")

  const urlCacheRef = useRef(new Map<string, string>())

  useEffect(() => {
    const cache = urlCacheRef.current
    return () => { cache.forEach((url) => URL.revokeObjectURL(url)); cache.clear() }
  }, [])

  const getObjectUrl = useCallback((file: File) => {
    const cache = urlCacheRef.current
    const key = `${file.name}_${file.size}_${file.lastModified}`
    if (!cache.has(key)) cache.set(key, URL.createObjectURL(file))
    return cache.get(key)!
  }, [])

  const canSchedule = !planLoading && hasFeature("post:schedule")
  const canUpload = !planLoading && hasFeature("storage:upload")
  const canPublish = !planLoading && hasFeature("post:publish")
  const postLimit = plan?.postLimit ?? 5
  const postsUsed = usage.postsThisMonth
  const limitReached = !planLoading && postsUsed >= postLimit
  const limitPct = Math.min(100, Math.round((postsUsed / postLimit) * 100))

  const selectedAccounts = accounts.filter((a) => selectedAccountIds.includes(a.accountId))

  const isValidScheduleTime = (date: string, time: string): boolean => {
    if (!date || !time) return false
    const [year, month, day] = date.split('-').map(Number)
    const [hours, minutes] = time.split(':').map(Number)
    const scheduledDateTime = new Date(year, month - 1, day, hours, minutes, 0, 0)
    const now = new Date()
    const minFutureTime = new Date(now.getTime() + (10 * 60 * 1000)) // 10 minutes minimum
    return scheduledDateTime > minFutureTime
  }
  const previewAccount = selectedAccounts[0]
  const selectedPlatforms = Array.from(new Set(selectedAccounts.map((a) => a.platform as Platform)))
  const hasYouTube = selectedPlatforms.includes("youtube")
  const hasInstagram = selectedPlatforms.includes("instagram")
  const maxChars = selectedPlatforms.length > 0
    ? Math.min(...selectedPlatforms.map((p) => PLATFORM_CHAR_LIMITS[p] ?? 2200))
    : 2200
  const activeContent =
    perPlatformMode && previewAccount && platformCaptions[previewAccount.platform as Platform]
      ? platformCaptions[previewAccount.platform as Platform]!
      : content
  const charCount = activeContent.length

  const handleToggleAccount = (id: string) => {
    setSelectedAccountIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), type === "error" ? 12000 : 5000)
  }

  const resetForm = () => {
    setContent("")
    setSelectedAccountIds([])
    setMediaFiles([])
    setScheduledDate("")
    setScheduledTime("")
    setTags([])
    setTagInput("")
    setScheduleOpen(false)
    setPlatformCaptions({})
    setPerPlatformMode(false)
    setActivePlatformTab(null)
    setIsRecurring(false)
    setIsEvergreen(false)
    setRecurringEndDate("")
    // Reset Instagram-specific state
    setInstagramLocation(undefined)
    setInstagramProducts([])
    setInstagramMentions([])
    setInstagramAltText("")
  }

  const addFiles = (incoming: File[]) => {
    const valid = incoming.filter((f) => {
      // Check file type
      const typeOk = (ACCEPTED_TYPES as readonly string[]).includes(f.type) || isVideo(f) || isImage(f)
      if (!typeOk) {
        showNotification("error", `"${f.name}" is not a supported file type`)
        return false
      }

      // Check file size
      const maxSize = isImage(f) ? MAX_IMAGE_SIZE_BYTES : MAX_FILE_SIZE_BYTES
      const maxSizeMB = isImage(f) ? MAX_IMAGE_SIZE_BYTES / (1024 * 1024) : MAX_FILE_SIZE_BYTES / (1024 * 1024)
      
      if (f.size > maxSize) {
        showNotification("error", `"${f.name}" is too large. Maximum size: ${maxSizeMB}MB (${formatBytes(f.size)} uploaded)`)
        return false
      }

      return true
    })
    
    if (valid.length === 0) return
    
    setMediaFiles((prev) => {
      const existing = new Set(prev.map((f) => `${f.name}_${f.size}`))
      return [...prev, ...valid.filter((f) => !existing.has(`${f.name}_${f.size}`))]
    })
  }

  const removeMedia = (index: number) => {
    setMediaFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const handleDragEnter = (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true) }
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true) }
  const handleDragLeave = (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false) }
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation()
    setIsDragging(false)
    const dropped = Array.from(e.dataTransfer.files)
    if (dropped.length > 0) addFiles(dropped)
  }

  const handleAddTag = () => {
    const trimmed = tagInput.trim()
    if (trimmed && !tags.includes(trimmed) && tags.length < 500) setTags((prev) => [...prev, trimmed])
    setTagInput("")
  }
  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); handleAddTag() }
  }

  const uploadAllMediaWithProgress = async (onOverallProgress: (pct: number) => void) => {
    const urls: string[] = []
    const total = mediaFiles.length
    if (total === 0) return urls
    for (let i = 0; i < total; i++) {
      const file = mediaFiles[i]
      const fileStartPct = (i / total) * 100
      const fileEndPct = ((i + 1) / total) * 100
      const response = await uploadMediaWithProgress(file, (filePct) => {
        onOverallProgress(Math.round(fileStartPct + (filePct / 100) * (fileEndPct - fileStartPct)))
      })
      // Use direct Cloudinary URL for social media platforms to avoid localtonet warning page
      const mediaUrl = response.file?.secureUrl || response.publicUrl || response.url
      urls.push(mediaUrl)
    }
    return urls
  }

  const getEffectiveContent = (platform: string) => {
    if (perPlatformMode && platformCaptions[platform as Platform]) return platformCaptions[platform as Platform]!
    return content
  }

  const buildPostData = (accountId: string, platform: Platform, mediaUrls: string[], status: PostStatus, scheduledAt?: Date) => {
    const baseData = {
      accountIds: [accountId],
      platform,
      content: getEffectiveContent(platform),
      tags: tags.length > 0 ? tags : undefined,
      mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
      mediaSource,
      status,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...(scheduledAt && { scheduledAt })
    }

    // Add Instagram-specific data if posting to Instagram
    if (platform === "instagram") {
      return {
        ...baseData,
        ...(instagramLocation && { instagramLocation }),
        ...(instagramProducts.length > 0 && { instagramProducts }),
        ...(instagramMentions.length > 0 && { instagramMentions }),
        ...(instagramAltText && { instagramAltText }),
        // Add reels options for video posts
        ...(mediaFiles.some(isVideo) && {
          instagramReelsOptions: {
            shareToFeed: true,
            allowComments: true,
            allowLikes: true,
            allowSharing: true,
            allowRemix: true
          }
        })
      }
    }

    return baseData
  }

  const saveRecurringTemplate = async () => {
    if (selectedAccounts.length === 0) return
    const acc = selectedAccounts[0]
    const res = await fetch("/api/v1/posts/recurring", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        platform: acc.platform,
        account_ids: selectedAccountIds,
        content, tags,
        frequency: recurringFrequency,
        interval_value: 1,
        end_at: recurringEndDate || null,
        next_run_at: scheduledDate && scheduledTime
          ? new Date(`${scheduledDate}T${scheduledTime}`).toISOString()
          : null,
      }),
    })
    if (!res.ok) throw new Error("Failed to save recurring template")
  }

  const addToEvergreenQueue = async (postId: string) => {
    const res = await fetch("/api/v1/posts/evergreen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ post_id: postId }),
    })
    if (!res.ok) throw new Error("Failed to add to evergreen queue")
  }

  const handlePublishNow = async () => {
    if (!canPublish) {
      setUpgradeTrigger("post:publish")
      setUpgradeOpen(true)
      return
    }
    
    if (!content || selectedAccountIds.length === 0) return
    setIsPublishing(true)
    setPublishProgress(0)
    setPublishStep("uploading")
    try {
      const mediaUrls = await uploadAllMediaWithProgress((pct) => {
        setPublishProgress(Math.round(pct * 0.6))
      })
      setPublishProgress(60)
      setPublishStep("publishing")

      const allResults = await Promise.all(
        selectedAccounts.map((acc) =>
          publishPost(buildPostData(acc.accountId, acc.platform as Platform, mediaUrls, "published"))
        )
      )
      const results = allResults.flat()
      setPublishProgress(100)
      setPublishStep("done")
      const failed = results.filter((r) => r.status === "failed")
      const succeeded = results.filter((r) => r.status !== "failed")
      await new Promise((resolve) => setTimeout(resolve, 600))
      if (failed.length === 0) {
        if (isEvergreen && succeeded[0]?.id) await addToEvergreenQueue(succeeded[0].id).catch(() => {})
        showNotification("success", `Published to ${succeeded.length} account${succeeded.length > 1 ? "s" : ""} successfully!`)
        resetForm(); refreshPlan()
      } else if (succeeded.length === 0) {
        showNotification("error", `Failed to publish: ${failed[0]?.error ?? "Unknown error"}`)
      } else {
        showNotification("error", `Published to ${succeeded.length} account(s), but ${failed.length} failed: ${failed[0]?.error ?? ""}`)
      }
    } catch (e) {
      showNotification("error", e instanceof Error ? e.message : "Failed to publish post")
    } finally {
      setIsPublishing(false)
      setPublishProgress(0)
      setPublishStep("idle")
    }
  }

  const handleSchedule = async () => {
    if (!content || selectedAccountIds.length === 0 || !scheduledDate || !scheduledTime) return
    
    // Validate scheduled time
    const [year, month, day] = scheduledDate.split('-').map(Number)
    const [hours, minutes] = scheduledTime.split(':').map(Number)
    const scheduledDateTime = new Date(year, month - 1, day, hours, minutes, 0, 0)
    const now = new Date()
    const minFutureTime = new Date(now.getTime() + (10 * 60 * 1000)) // 10 minutes minimum for Facebook
    
    if (scheduledDateTime <= minFutureTime) {
      showNotification("error", "Scheduled time must be at least 10 minutes in the future")
      return
    }
    
    setIsScheduling(true); setScheduleOpen(false)
    setPublishProgress(0)
    setPublishStep("uploading")
    try {
      const mediaUrls = await uploadAllMediaWithProgress((pct) => {
        setPublishProgress(Math.round(pct * 0.6))
      })
      setPublishProgress(60)
      setPublishStep("publishing")

      const allResults = await Promise.all(
        selectedAccounts.map((acc) => {
          const scheduledDateTime = (() => {
            // Create date in local timezone instead of UTC
            const [year, month, day] = scheduledDate.split('-').map(Number)
            const [hours, minutes] = scheduledTime.split(':').map(Number)
            return new Date(year, month - 1, day, hours, minutes, 0, 0)
          })()
          return publishPost(buildPostData(acc.accountId, acc.platform as Platform, mediaUrls, "scheduled", scheduledDateTime))
        })
      )
      const results = allResults.flat()
      setPublishProgress(100)
      setPublishStep("done")
      const failed = results.filter((r) => r.status === "failed")
      const succeeded = results.filter((r) => r.status !== "failed")
      await new Promise((resolve) => setTimeout(resolve, 600))
      if (failed.length === 0) {
        if (isRecurring) await saveRecurringTemplate().catch(() => {})
        if (isEvergreen && succeeded[0]?.id) await addToEvergreenQueue(succeeded[0].id).catch(() => {})
        showNotification("success", `Scheduled ${succeeded.length} account${succeeded.length > 1 ? "s" : ""} for ${scheduledDate} at ${scheduledTime}!`)
        resetForm(); refreshPlan()
      } else if (succeeded.length === 0) {
        showNotification("error", `Failed to schedule: ${failed[0]?.error ?? "Unknown error"}`)
      } else {
        showNotification("error", `Scheduled ${succeeded.length} account(s), but ${failed.length} failed`)
      }
    } catch (e) {
      showNotification("error", e instanceof Error ? e.message : "Failed to schedule post")
    } finally {
      setIsScheduling(false)
      setPublishProgress(0)
      setPublishStep("idle")
    }
  }

  const handleSaveDraft = async () => {
    if (!content || selectedAccountIds.length === 0) return
    setIsSavingDraft(true)
    try {
      const acc = selectedAccounts[0]
      await publishPost(buildPostData(acc.accountId, acc.platform as Platform, [], "draft"))
      showNotification("success", "Saved as draft!")
      resetForm()
    } catch (e) {
      showNotification("error", e instanceof Error ? e.message : "Failed to save draft")
    } finally { setIsSavingDraft(false) }
  }

  const firstImage = mediaFiles.find(isImage)
  const firstVideo = mediaFiles.find(isVideo)
  const previewImageUrl = firstImage ? getObjectUrl(firstImage) : null
  const previewVideoUrl = firstVideo ? getObjectUrl(firstVideo) : null
  const canSubmit = content.trim().length > 0 && selectedAccountIds.length > 0

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      <UpgradeModal open={upgradeOpen} onClose={() => setUpgradeOpen(false)} trigger={upgradeTrigger} />

      {notification && (
        <div className={`flex items-center gap-3 px-6 py-3 text-sm shrink-0 ${
          notification.type === "success"
            ? "bg-green-500/10 text-green-600 dark:text-green-400 border-b border-green-500/20"
            : "bg-red-500/10 text-red-600 dark:text-red-400 border-b border-red-500/20"
        }`}>
          {notification.type === "success"
            ? <CheckCircle2 className="h-4 w-4 shrink-0" />
            : <XCircle className="h-4 w-4 shrink-0" />}
          <span className="flex-1">
            {notification.message}
            {notification.type === "error" && (notification.message.includes("reconnect") || notification.message.includes("permissions")) && (
              <Link href="/dashboard/accounts" className="ml-2 underline font-medium hover:opacity-80">Go to Accounts →</Link>
            )}
          </span>
          <button onClick={() => setNotification(null)}>
            <X className="h-3.5 w-3.5 opacity-60 hover:opacity-100" />
          </button>
        </div>
      )}

      <div className="flex flex-1 min-h-0 divide-x divide-border">
        <div className="flex flex-col flex-1 min-w-0">
          <div className="px-6 py-4 border-b shrink-0">
            <h1 className="text-xl font-semibold tracking-tight">Create a post</h1>
          </div>

          {!planLoading && plan && (
            <PlanBanner
              planName={plan.name}
              postsUsed={postsUsed}
              postLimit={postLimit}
              limitReached={limitReached}
              limitPct={limitPct}
              onUpgrade={() => { setUpgradeTrigger("post_limit"); setUpgradeOpen(true) }}
            />
          )}

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            <AccountSelector
              accounts={accounts}
              selectedAccountIds={selectedAccountIds}
              onToggle={handleToggleAccount}
            />

            {selectedPlatforms.length > 0 && (
              <PlatformCaptionToggle
                selectedPlatforms={selectedPlatforms}
                perPlatformMode={perPlatformMode}
                onToggle={() => {
                  setPerPlatformMode((v) => !v)
                  if (!perPlatformMode) setActivePlatformTab(selectedPlatforms[0] ?? null)
                  else setActivePlatformTab(null)
                }}
              />
            )}

            {perPlatformMode && selectedPlatforms.length > 0 && (
              <PlatformCaptionTabs
                platforms={selectedPlatforms}
                activePlatformTab={activePlatformTab}
                platformCaptions={platformCaptions}
                onSelectTab={setActivePlatformTab}
              />
            )}

            <PostEditor
              content={content}
              onContentChange={setContent}
              platformCaptions={platformCaptions}
              onPlatformCaptionChange={(platform, value) =>
                setPlatformCaptions((prev) => ({ ...prev, [platform]: value }))
              }
              activePlatformTab={activePlatformTab}
              perPlatformMode={perPlatformMode}
              mediaFiles={mediaFiles}
              onAddFiles={addFiles}
              onRemoveMedia={removeMedia}
              isDragging={isDragging}
              onDragEnter={handleDragEnter}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              mediaSource={mediaSource}
              onMediaSourceChange={setMediaSource}
              charCount={charCount}
              maxChars={maxChars}
              canUpload={canUpload}
              planLoading={planLoading}
              emojiOpen={emojiOpen}
              onEmojiOpenChange={setEmojiOpen}
              onInsertEmoji={(emoji) => { setContent((prev) => prev + emoji); setEmojiOpen(false) }}
              onInsertHashtag={() => setContent((prev) => prev + " #")}
              onUpgradeUpload={() => { setUpgradeTrigger("storage:upload"); setUpgradeOpen(true) }}
              getObjectUrl={getObjectUrl}
            />

            {hasYouTube && (
              <YouTubeOptions
                tags={tags}
                tagInput={tagInput}
                onTagInputChange={setTagInput}
                onAddTag={handleAddTag}
                onRemoveTag={(tag) => setTags((prev) => prev.filter((t) => t !== tag))}
                onTagKeyDown={handleTagKeyDown}
              />
            )}

            {hasInstagram && (
              <InstagramOptions
                location={instagramLocation}
                onLocationChange={setInstagramLocation}
                products={instagramProducts}
                onAddProduct={(product) => setInstagramProducts(prev => [...prev, product])}
                onRemoveProduct={(productId) => setInstagramProducts(prev => prev.filter(p => p.id !== productId))}
                mentions={instagramMentions}
                onAddMention={(mention) => setInstagramMentions(prev => [...prev, mention])}
                onRemoveMention={(username) => setInstagramMentions(prev => prev.filter(m => m.username !== username))}
                altText={instagramAltText}
                onAltTextChange={setInstagramAltText}
                isStoryMode={false} // Would be determined by media type/user selection
                isReelsMode={mediaFiles.some(isVideo)} // Auto-detect based on video presence
              />
            )}

            <PostOptions
              isRecurring={isRecurring}
              onToggleRecurring={() => setIsRecurring((v) => !v)}
              recurringFrequency={recurringFrequency}
              onFrequencyChange={setRecurringFrequency}
              recurringEndDate={recurringEndDate}
              onEndDateChange={setRecurringEndDate}
              isEvergreen={isEvergreen}
              onToggleEvergreen={() => setIsEvergreen((v) => !v)}
            />
          </div>

          <BottomBar
            canPublish={canSubmit && canPublish}
            canSchedule={canSchedule}
            planLoading={planLoading}
            isPublishing={isPublishing}
            isScheduling={isScheduling}
            isSavingDraft={isSavingDraft}
            publishProgress={publishProgress}
            publishStep={publishStep}
            limitReached={limitReached}
            postLimit={postLimit}
            planName={plan?.name ?? "Free"}
            scheduledDate={scheduledDate}
            scheduledTime={scheduledTime}
            onScheduledDateChange={setScheduledDate}
            onScheduledTimeChange={setScheduledTime}
            scheduleOpen={scheduleOpen}
            onScheduleOpenChange={setScheduleOpen}
            onPublishNow={handlePublishNow}
            onSchedule={handleSchedule}
            onSaveDraft={handleSaveDraft}
            onUpgradeSchedule={() => { setUpgradeTrigger("post:schedule"); setUpgradeOpen(true) }}
            onUpgradePlan={() => { setUpgradeTrigger("post_limit"); setUpgradeOpen(true) }}
            isRecurring={isRecurring}
            recurringFrequency={recurringFrequency}
            recurringEndDate={recurringEndDate}
          />
        </div>

        <PreviewPanel
          selectedAccount={previewAccount}
          activeContent={activeContent}
          previewImageUrl={previewImageUrl}
          previewVideoUrl={previewVideoUrl}
          mediaFilesCount={mediaFiles.length}
          perPlatformMode={perPlatformMode}
          platformCaptions={platformCaptions}
          isRecurring={isRecurring}
          isEvergreen={isEvergreen}
          recurringFrequency={recurringFrequency}
          selectedAccountsCount={selectedAccountIds.length}
        />
      </div>
    </div>
  )
}
