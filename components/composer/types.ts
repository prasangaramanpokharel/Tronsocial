import type { Platform, MediaSource } from "@/types/social"

export const PLATFORM_CHAR_LIMITS: Record<string, number> = {
  facebook: 63206,
  instagram: 2200,
  tiktok: 2200,
  youtube: 5000,
}

export const ACCEPTED_TYPES = [
  "image/jpeg", "image/png", "image/gif", "image/webp",
  "video/mp4", "video/quicktime", "video/x-msvideo", "video/webm",
  "video/x-matroska", "video/mpeg", "video/3gpp",
]

export const ACCEPTED_ATTR =
  "image/jpeg,image/png,image/gif,image/webp,video/mp4,video/quicktime,video/x-msvideo,video/webm,video/x-matroska,video/mpeg,video/3gpp,.jpg,.jpeg,.png,.gif,.webp,.mp4,.mov,.avi,.webm,.mkv,.mpeg,.3gp"

export const EMOJIS = [
  "😀","😂","😍","🔥","👍","🎉","💯","✨","🙌","❤️",
  "😎","🚀","💡","🌟","👀","😮","🤔","💪","🎯","📱",
]

export const platformInfo: Record<string, { name: string; color: string; textColor: string }> = {
  facebook: { name: "Facebook", color: "bg-blue-500", textColor: "text-blue-600" },
  instagram: { name: "Instagram", color: "bg-pink-500", textColor: "text-pink-600" },
  tiktok: { name: "TikTok", color: "bg-black dark:bg-white", textColor: "text-black dark:text-white" },
  youtube: { name: "YouTube", color: "bg-red-600", textColor: "text-red-600" },
}

export function isVideo(file: File) {
  return file.type.startsWith("video/") || /\.(mp4|mov|avi|webm|mkv|mpeg|3gp)$/i.test(file.name)
}

export function isImage(file: File) {
  return file.type.startsWith("image/") || /\.(jpg|jpeg|png|gif|webp)$/i.test(file.name)
}

export function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export interface ComposerState {
  content: string
  selectedAccountId: string
  mediaSource: MediaSource
  mediaFiles: File[]
  scheduledDate: string
  scheduledTime: string
  tags: string[]
  tagInput: string
  perPlatformMode: boolean
  activePlatformTab: Platform | null
  platformCaptions: Partial<Record<Platform, string>>
  isRecurring: boolean
  recurringFrequency: "daily" | "weekly" | "monthly"
  recurringEndDate: string
  isEvergreen: boolean
}
