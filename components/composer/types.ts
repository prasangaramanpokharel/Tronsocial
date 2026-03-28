import { PLATFORM_CHAR_LIMITS, MAX_FILE_SIZE_BYTES, MAX_IMAGE_SIZE_BYTES, ALLOWED_MIME_TYPES } from "@/lib/constants"

// Re-export constants for backward compatibility
export { PLATFORM_CHAR_LIMITS, MAX_FILE_SIZE_BYTES, MAX_IMAGE_SIZE_BYTES }

export const ACCEPTED_TYPES = ALLOWED_MIME_TYPES

export const ACCEPTED_ATTR =
  "image/jpeg,image/png,image/gif,image/webp,video/mp4,video/quicktime,video/x-msvideo,video/webm,video/x-matroska,video/mpeg,video/3gpp,.jpg,.jpeg,.png,.gif,.webp,.mp4,.mov,.avi,.webm,.mkv,.mpeg,.3gp"

// Legacy exports for backward compatibility
export const MAX_FILE_SIZE_MB = 25
export const MAX_IMAGE_SIZE_MB = 10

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
