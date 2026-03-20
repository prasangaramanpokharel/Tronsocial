"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar, Clock, Lock, ChevronDown, AlertTriangle, RefreshCw } from "lucide-react"

interface BottomBarProps {
  canPublish: boolean
  canSchedule: boolean
  planLoading: boolean
  isPublishing: boolean
  isScheduling: boolean
  isSavingDraft: boolean
  publishProgress?: number
  publishStep?: "idle" | "uploading" | "publishing" | "done"
  limitReached: boolean
  postLimit: number
  planName: string
  scheduledDate: string
  scheduledTime: string
  onScheduledDateChange: (v: string) => void
  onScheduledTimeChange: (v: string) => void
  scheduleOpen: boolean
  onScheduleOpenChange: (open: boolean) => void
  onPublishNow: () => void
  onSchedule: () => void
  onSaveDraft: () => void
  onUpgradeSchedule: () => void
  onUpgradePlan: () => void
  isRecurring: boolean
  recurringFrequency: string
  recurringEndDate: string
}

export function BottomBar({
  canPublish, canSchedule, planLoading,
  isPublishing, isScheduling, isSavingDraft,
  publishProgress = 0, publishStep = "idle",
  limitReached, postLimit, planName,
  scheduledDate, scheduledTime,
  onScheduledDateChange, onScheduledTimeChange,
  scheduleOpen, onScheduleOpenChange,
  onPublishNow, onSchedule, onSaveDraft,
  onUpgradeSchedule, onUpgradePlan,
  isRecurring, recurringFrequency, recurringEndDate,
}: BottomBarProps) {
  const isValidScheduleTime = (date: string, time: string): boolean => {
    if (!date || !time) return false
    const [year, month, day] = date.split('-').map(Number)
    const [hours, minutes] = time.split(':').map(Number)
    const scheduledDateTime = new Date(year, month - 1, day, hours, minutes, 0, 0)
    const now = new Date()
    const minFutureTime = new Date(now.getTime() + (10 * 60 * 1000)) // 10 minutes minimum for Facebook
    return scheduledDateTime > minFutureTime
  }

  const canScheduleForm = canPublish && scheduledDate !== "" && scheduledTime !== "" && isValidScheduleTime(scheduledDate, scheduledTime)
  const isActive = isPublishing || isScheduling

  const todayStr = new Date().toISOString().slice(0, 10)

  const publishLabel = (() => {
    if (!isPublishing) return "Post now"
    if (publishStep === "uploading") return `Uploading… ${publishProgress}%`
    if (publishStep === "publishing") return `Publishing… ${publishProgress}%`
    if (publishStep === "done") return "Done! 100%"
    return "Posting…"
  })()

  const scheduleLabel = (() => {
    if (!isScheduling) return "Confirm Schedule"
    if (publishStep === "uploading") return `Uploading… ${publishProgress}%`
    if (publishStep === "publishing") return `Scheduling… ${publishProgress}%`
    if (publishStep === "done") return "Done! 100%"
    return "Scheduling…"
  })()

  return (
    <div className="shrink-0 border-t bg-background flex flex-col">
      {isActive && (
        <div className="h-1 w-full bg-muted overflow-hidden">
          <div
            className="h-full bg-foreground transition-all duration-300 ease-out"
            style={{ width: `${publishProgress}%` }}
          />
        </div>
      )}

      <div className="px-6 py-3 flex flex-col gap-2">
      {limitReached && (
        <div className="flex items-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2 text-xs text-red-600">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1">
            You&apos;ve reached your {postLimit}-post {planName} plan limit for this month.
          </span>
          <button
            onClick={onUpgradePlan}
            className="font-semibold underline underline-offset-2 hover:no-underline shrink-0"
          >
            Upgrade to Pro →
          </button>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <button
          onClick={onSaveDraft}
          disabled={isSavingDraft || !canPublish}
          className="text-sm text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40 disabled:pointer-events-none underline-offset-2 hover:underline"
        >
          {isSavingDraft ? "Saving…" : "Save as draft"}
        </button>

        <div className="flex items-center gap-2">
          {!canSchedule && !planLoading ? (
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 h-9 opacity-70"
              onClick={onUpgradeSchedule}
              disabled={!canPublish}
            >
              <Lock className="h-3.5 w-3.5" />
              Schedule for later
              <span className="ml-0.5 text-[10px] bg-blue-500/15 text-blue-600 px-1.5 py-0.5 rounded-full font-semibold">Pro</span>
            </Button>
          ) : (
            <Popover open={scheduleOpen} onOpenChange={onScheduleOpenChange}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 h-9"
                  disabled={!canPublish || isPublishing || isScheduling}
                >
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
                      <Input
                        type="date"
                        value={scheduledDate}
                        min={todayStr}
                        onChange={(e) => onScheduledDateChange(e.target.value)}
                        className="pl-8 h-9 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs font-medium mb-1.5 block">Time</Label>
                    <div className="relative">
                      <Clock className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
                      <Input
                        type="time"
                        value={scheduledTime}
                        onChange={(e) => onScheduledTimeChange(e.target.value)}
                        className="pl-8 h-9 text-sm"
                      />
                    </div>
                  </div>
                  {isRecurring && (
                    <div className="rounded-md bg-blue-500/10 border border-blue-500/20 px-3 py-2 flex items-center gap-2 text-xs text-blue-700">
                      <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                      Repeats {recurringFrequency}
                      {recurringEndDate && ` until ${recurringEndDate}`}
                    </div>
                   )}
                   {scheduledDate && scheduledTime && !isValidScheduleTime(scheduledDate, scheduledTime) && (
                     <div className="rounded-md bg-red-500/10 border border-red-500/20 px-3 py-2 flex items-center gap-2 text-xs text-red-700">
                       <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                       Scheduled time must be at least 10 minutes in the future
                     </div>
                   )}
                   <Button
                    onClick={onSchedule}
                    disabled={isScheduling || isPublishing || !canScheduleForm}
                    className="w-full gap-2"
                    size="sm"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    {scheduleLabel}
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
          )}

          <Button
            onClick={onPublishNow}
            disabled={isPublishing || isScheduling || !canPublish || limitReached}
            size="sm"
            className="h-9 px-5 gap-2 bg-foreground text-background hover:bg-foreground/90 dark:bg-foreground dark:text-background disabled:opacity-40"
          >
            {publishLabel}
          </Button>
        </div>
      </div>
      </div>
    </div>
  )
}
