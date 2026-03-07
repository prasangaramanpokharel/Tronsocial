"use client"

import { useState, useCallback } from "react"
import { CheckCircle2, XCircle, X } from "lucide-react"
import { useAccounts } from "@/contexts/AccountsContext"
import { usePlan } from "@/hooks/usePlan"
import { publishPost, uploadMediaWithProgress } from "@/services/api/social-api"
import { UpgradeModal } from "@/components/upgrade-modal"
import { PlanBanner } from "@/components/composer/PlanBanner"
import { AccountSelector } from "@/components/composer/AccountSelector"
import { PlatformCaptionToggle, PlatformCaptionTabs } from "@/components/composer/PlatformCaptionTabs"
import { PostEditor } from "@/components/composer/PostEditor"
import { YouTubeOptions } from "@/components/composer/YouTubeOptions"
import { PostOptions } from "@/components/composer/PostOptions"
import { BottomBar } from "@/components/composer/BottomBar"
import { PreviewPanel } from "@/components/composer/PreviewPanel"
import {
  ACCEPTED_TYPES, PLATFORM_CHAR_LIMITS,
  isVideo, isImage,
} from "@/components/composer/types"
import type { Platform, MediaSource } from "@/types/social"

export default function ComposerPage() {
  const { accounts, updateAccount } = useAccounts()
  const { plan, usage, hasFeature, isLoading: planLoading, refresh: refreshPlan } = usePlan()

  // Core state
  const [content, setContent] = useState("")
  const [selectedAccountId, setSelectedAccountId] = useState<string>("")
  const [mediaSource, setMediaSource] = useState<MediaSource>("local")
  const [mediaFiles, setMediaFiles] = useState<File[]>([])
  const [scheduledDate, setScheduledDate] = useState("")
  const [scheduledTime, setScheduledTime] = useState("")
  const [tags, setTags] = useState<string[]>([])
  const [tagInput, setTagInput] = useState("")

  // UI state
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

  // Per-platform captions
  const [perPlatformMode, setPerPlatformMode] = useState(false)
  const [activePlatformTab, setActivePlatformTab] = useState<Platform | null>(null)
  const [platformCaptions, setPlatformCaptions] = useState<Partial<Record<Platform, string>>>({})

  // Post options
  const [isRecurring, setIsRecurring] = useState(false)
  const [recurringFrequency, setRecurringFrequency] = useState<"daily" | "weekly" | "monthly">("weekly")
  const [recurringEndDate, setRecurringEndDate] = useState("")
  const [isEvergreen, setIsEvergreen] = useState(false)

  // Object URL cache (stable previews without re-creating)
  const previewUrls = useCallback(() => {
    const cache = new Map<string, string>()
    return (file: File) => {
      const key = `${file.name}_${file.size}_${file.lastModified}`
      if (!cache.has(key)) cache.set(key, URL.createObjectURL(file))
      return cache.get(key)!
    }
  }, [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const getObjectUrl = useCallback(previewUrls(), [])

  // Derived plan
  const canSchedule = !planLoading && hasFeature("post:schedule")
  const canUpload = !planLoading && hasFeature("storage:upload")
  const postLimit = plan?.postLimit ?? 5
  const postsUsed = usage.postsThisMonth
  const limitReached = !planLoading && postsUsed >= postLimit
  const limitPct = Math.min(100, Math.round((postsUsed / postLimit) * 100))

  const selectedAccount = accounts.find((acc) => acc.accountId === selectedAccountId)
  const selectedPlatform = selectedAccount?.platform as Platform | undefined
  const maxChars = selectedPlatform ? (PLATFORM_CHAR_LIMITS[selectedPlatform] ?? 2200) : 2200
  const activeContent =
    perPlatformMode && selectedPlatform && platformCaptions[selectedPlatform]
      ? platformCaptions[selectedPlatform]!
      : content
  const charCount = activeContent.length

  // Notification helper
  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message })
    setTimeout(() => setNotification(null), 5000)
  }

  const resetForm = () => {
    setContent("")
    setSelectedAccountId("")
    setMediaFiles([])
    setScheduledDate("")
    setScheduledTime("")
    setTags([])
    setTagInput("")
    setScheduleOpen(false)
    setPlatformCaptions({})
    setPerPlatformMode(false)
    setIsRecurring(false)
    setIsEvergreen(false)
    setRecurringEndDate("")
  }

  // Media management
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

  const removeMedia = (index: number) => {
    setMediaFiles((prev) => prev.filter((_, i) => i !== index))
  }

  // Drag handlers
  const handleDragEnter = (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true) }
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true) }
  const handleDragLeave = (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false) }
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation()
    setIsDragging(false)
    const dropped = Array.from(e.dataTransfer.files)
    if (dropped.length > 0) addFiles(dropped)
  }

  // Tag management
  const handleAddTag = () => {
    const trimmed = tagInput.trim()
    if (trimmed && !tags.includes(trimmed) && tags.length < 500) setTags((prev) => [...prev, trimmed])
    setTagInput("")
  }
  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); handleAddTag() }
  }

  // Token helpers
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

  const persistRefreshedTokens = (results: { accountId?: string; newAccessToken?: string; newTokenExpiresAt?: string }[]) => {
    for (const r of results) {
      if (r.newAccessToken && r.accountId) {
        updateAccount(r.accountId, {
          accessToken: r.newAccessToken,
          tokenExpiresAt: r.newTokenExpiresAt ? new Date(r.newTokenExpiresAt) : undefined,
        })
      }
    }
  }

  const uploadAllMediaWithProgress = async (onOverallProgress: (pct: number) => void) => {
    const urls: string[] = []
    const total = mediaFiles.length
    if (total === 0) return urls
    for (let i = 0; i < total; i++) {
      const file = mediaFiles[i]
      const fileStartPct = (i / total) * 100
      const fileEndPct = ((i + 1) / total) * 100
      const { url } = await uploadMediaWithProgress(file, (filePct) => {
        onOverallProgress(Math.round(fileStartPct + (filePct / 100) * (fileEndPct - fileStartPct)))
      })
      urls.push(url)
    }
    return urls
  }

  const getEffectiveContent = (platform: string) => {
    if (perPlatformMode && platformCaptions[platform as Platform]) return platformCaptions[platform as Platform]!
    return content
  }

  const saveRecurringTemplate = async () => {
    if (!selectedAccount) return
    await fetch("/api/v1/posts/recurring", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        platform: selectedAccount.platform,
        account_ids: [selectedAccountId],
        content, tags,
        frequency: recurringFrequency,
        interval_value: 1,
        end_at: recurringEndDate || null,
        next_run_at: scheduledDate && scheduledTime
          ? new Date(`${scheduledDate}T${scheduledTime}`).toISOString()
          : null,
      }),
    })
  }

  const addToEvergreenQueue = async (postId: string) => {
    await fetch("/api/v1/posts/evergreen", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ post_id: postId }),
    })
  }

  // Actions
  const handlePublishNow = async () => {
    if (!content || !selectedAccountId) return
    setIsPublishing(true)
    setPublishProgress(0)
    setPublishStep("uploading")
    try {
      // Upload phase: 0 → 60%
      const mediaUrls = await uploadAllMediaWithProgress((pct) => {
        setPublishProgress(Math.round(pct * 0.6))
      })
      // Publishing phase: 60 → 90%
      setPublishProgress(60)
      setPublishStep("publishing")
      const acc = accounts.find((a) => a.accountId === selectedAccountId)!
      const ids = [selectedAccountId]
      const tokens = buildTokenMaps(ids)
      const results = await publishPost({
        accountIds: ids, ...tokens,
        platform: acc.platform,
        content: getEffectiveContent(acc.platform),
        tags: tags.length > 0 ? tags : undefined,
        mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
        mediaSource, status: "published",
        createdAt: new Date(), updatedAt: new Date(),
      })
      persistRefreshedTokens(results)
      // Done: 100%
      setPublishProgress(100)
      setPublishStep("done")
      const failed = results.filter((r) => r.status === "failed")
      const succeeded = results.filter((r) => r.status !== "failed")
      await new Promise((res) => setTimeout(res, 600))
      if (failed.length === 0) {
        if (isEvergreen && succeeded[0]?.id) await addToEvergreenQueue(succeeded[0].id).catch(() => {})
        showNotification("success", "Published successfully!")
        resetForm(); refreshPlan()
      } else if (succeeded.length === 0) {
        showNotification("error", `Failed to publish: ${failed[0]?.error ?? "Unknown error"}`)
      } else {
        showNotification("error", `Published to ${succeeded.length} account(s), but ${failed.length} failed`)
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
    if (!content || !selectedAccountId || !scheduledDate || !scheduledTime) return
    setIsScheduling(true); setScheduleOpen(false)
    setPublishProgress(0)
    setPublishStep("uploading")
    try {
      // Upload phase: 0 → 60%
      const mediaUrls = await uploadAllMediaWithProgress((pct) => {
        setPublishProgress(Math.round(pct * 0.6))
      })
      // Publishing phase: 60 → 90%
      setPublishProgress(60)
      setPublishStep("publishing")
      const acc = accounts.find((a) => a.accountId === selectedAccountId)!
      const ids = [selectedAccountId]
      const tokens = buildTokenMaps(ids)
      const results = await publishPost({
        accountIds: ids, ...tokens,
        platform: acc.platform,
        content: getEffectiveContent(acc.platform),
        tags: tags.length > 0 ? tags : undefined,
        mediaUrls: mediaUrls.length > 0 ? mediaUrls : undefined,
        mediaSource,
        scheduledAt: new Date(`${scheduledDate}T${scheduledTime}`),
        status: "scheduled",
        createdAt: new Date(), updatedAt: new Date(),
      })
      persistRefreshedTokens(results)
      // Done: 100%
      setPublishProgress(100)
      setPublishStep("done")
      const failed = results.filter((r) => r.status === "failed")
      const succeeded = results.filter((r) => r.status !== "failed")
      await new Promise((res) => setTimeout(res, 600))
      if (failed.length === 0) {
        if (isRecurring) await saveRecurringTemplate().catch(() => {})
        if (isEvergreen && succeeded[0]?.id) await addToEvergreenQueue(succeeded[0].id).catch(() => {})
        showNotification("success", `Scheduled for ${scheduledDate} at ${scheduledTime}!`)
        resetForm(); refreshPlan()
      } else if (succeeded.length === 0) {
        showNotification("error", `Failed to schedule: ${failed[0]?.error ?? "Unknown error"}`)
      } else {
        showNotification("error", `Scheduled for ${succeeded.length} account(s), but ${failed.length} failed`)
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
    if (!content || !selectedAccountId) return
    setIsSavingDraft(true)
    try {
      const acc = accounts.find((a) => a.accountId === selectedAccountId)!
      const ids = [selectedAccountId]
      const tokens = buildTokenMaps(ids)
      const results = await publishPost({
        accountIds: ids, ...tokens,
        platform: acc.platform, content,
        tags: tags.length > 0 ? tags : undefined,
        mediaUrls: [], mediaSource, status: "draft",
        createdAt: new Date(), updatedAt: new Date(),
      })
      persistRefreshedTokens(results)
      showNotification("success", "Saved as draft!")
      resetForm()
    } catch (e) {
      showNotification("error", e instanceof Error ? e.message : "Failed to save draft")
    } finally { setIsSavingDraft(false) }
  }

  // Preview helpers
  const firstImage = mediaFiles.find(isImage)
  const firstVideo = mediaFiles.find(isVideo)
  const previewImageUrl = firstImage ? getObjectUrl(firstImage) : null
  const previewVideoUrl = firstVideo ? getObjectUrl(firstVideo) : null
  const canPublish = content.trim().length > 0 && !!selectedAccountId
  const platformTabList: Platform[] = selectedPlatform ? [selectedPlatform] : []

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      <UpgradeModal open={upgradeOpen} onClose={() => setUpgradeOpen(false)} trigger={upgradeTrigger} />

      {/* Notification bar */}
      {notification && (
        <div className={`flex items-center gap-3 px-6 py-3 text-sm shrink-0 ${
          notification.type === "success"
            ? "bg-green-500/10 text-green-700 dark:text-green-400 border-b border-green-500/20"
            : "bg-red-500/10 text-red-700 dark:text-red-400 border-b border-red-500/20"
        }`}>
          {notification.type === "success"
            ? <CheckCircle2 className="h-4 w-4 shrink-0" />
            : <XCircle className="h-4 w-4 shrink-0" />}
          <span className="flex-1">{notification.message}</span>
          <button onClick={() => setNotification(null)}>
            <X className="h-3.5 w-3.5 opacity-60 hover:opacity-100" />
          </button>
        </div>
      )}

      <div className="flex flex-1 min-h-0 divide-x divide-border">
        {/* LEFT PANEL */}
        <div className="flex flex-col flex-1 min-w-0">
          <div className="px-6 py-4 border-b shrink-0">
            <h1 className="text-lg font-semibold tracking-tight">Create a post</h1>
          </div>

          {/* Plan banner */}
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
            {/* Account selector */}
            <AccountSelector
              accounts={accounts}
              selectedAccountId={selectedAccountId}
              selectedAccount={selectedAccount}
              onSelect={setSelectedAccountId}
            />

            {/* Per-platform caption toggle */}
            {selectedPlatform && (
              <PlatformCaptionToggle
                selectedPlatform={selectedPlatform}
                perPlatformMode={perPlatformMode}
                onToggle={() => {
                  setPerPlatformMode((v) => !v)
                  if (!perPlatformMode) setActivePlatformTab(selectedPlatform)
                  else setActivePlatformTab(null)
                }}
              />
            )}

            {/* Per-platform tab bar */}
            {perPlatformMode && platformTabList.length > 0 && (
              <PlatformCaptionTabs
                platforms={platformTabList}
                activePlatformTab={activePlatformTab}
                platformCaptions={platformCaptions}
                onSelectTab={setActivePlatformTab}
                onDisable={() => { setPerPlatformMode(false); setActivePlatformTab(null) }}
              />
            )}

            {/* Post editor */}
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

            {/* YouTube options */}
            {selectedAccount?.platform === "youtube" && (
              <YouTubeOptions
                tags={tags}
                tagInput={tagInput}
                onTagInputChange={setTagInput}
                onAddTag={handleAddTag}
                onRemoveTag={(tag) => setTags((prev) => prev.filter((t) => t !== tag))}
                onTagKeyDown={handleTagKeyDown}
              />
            )}

            {/* Recurring & Evergreen */}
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

          {/* Bottom bar */}
          <BottomBar
            canPublish={canPublish}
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

        {/* RIGHT PANEL — Preview */}
        <PreviewPanel
          selectedAccount={selectedAccount}
          activeContent={activeContent}
          previewImageUrl={previewImageUrl}
          previewVideoUrl={previewVideoUrl}
          mediaFilesCount={mediaFiles.length}
          perPlatformMode={perPlatformMode}
          platformCaptions={platformCaptions}
          isRecurring={isRecurring}
          isEvergreen={isEvergreen}
          recurringFrequency={recurringFrequency}
        />
      </div>
    </div>
  )
}
