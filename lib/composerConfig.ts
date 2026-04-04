/**
 * Composer configuration constants and settings.
 * Centralized configuration for the post composer component.
 */

import { PLATFORM_CHAR_LIMITS, ALLOWED_MIME_TYPES } from "@/lib/constants"

/**
 * Accepted file types for media upload (MIME types)
 */
export const ACCEPTED_TYPES = ALLOWED_MIME_TYPES

/**
 * File input accept attribute string for image and video uploads.
 * Lists all supported file extensions and MIME types.
 */
export const ACCEPTED_ATTR =
  "image/jpeg,image/png,image/gif,image/webp,video/mp4,video/quicktime,video/x-msvideo,video/webm,video/x-matroska,video/mpeg,video/3gpp,.jpg,.jpeg,.png,.gif,.webp,.mp4,.mov,.avi,.webm,.mkv,.mpeg,.3gp"

/**
 * Legacy file size limits (in MB) for backward compatibility.
 */
export const MAX_FILE_SIZE_MB = 25
export const MAX_IMAGE_SIZE_MB = 10

/**
 * Emoji suggestions for posts
 */
export const EMOJIS = [
  "😀", "😂", "😍", "🔥", "👍", "🎉", "💯", "✨", "🙌", "❤️",
  "😎", "🚀", "💡", "🌟", "👀", "😮", "🤔", "💪", "🎯", "📱",
]

/**
 * Platform metadata including display names and Tailwind colors.
 * Used for styling platform badges and indicators.
 */
export const platformInfo: Record<string, { name: string; color: string; textColor: string }> = {
  facebook: { name: "Facebook", color: "bg-blue-500", textColor: "text-blue-600" },
  instagram: { name: "Instagram", color: "bg-pink-500", textColor: "text-pink-600" },
  tiktok: { name: "TikTok", color: "bg-black dark:bg-white", textColor: "text-black dark:text-white" },
  youtube: { name: "YouTube", color: "bg-red-600", textColor: "text-red-600" },
}

/**
 * Re-export platform character limits for easy access
 */
export { PLATFORM_CHAR_LIMITS }
