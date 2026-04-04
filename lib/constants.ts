/**
 * Application constants - centralized configuration values
 */

// Graph API Configuration
// Updated to v25.0 (latest stable as of Feb 2026)
// v25.0 provides:
// - Better async error debugging for automation
// - Automation-first ad system (Advantage+)
// - New metrics system (reach/impressions → views)
// - Future-proof for 2026+ deprecations
export const GRAPH_API_VERSION = "v25.0"
export const GRAPH_API_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`

// File upload limits (in bytes)
export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024 // 25MB for storage providers
export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024 // 10MB for images
export const MAX_VIDEO_SIZE_BYTES = 100 * 1024 * 1024 // 100MB for videos

// Supported MIME types
export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/jpg", 
  "image/png",
  "image/gif",
  "image/webp",
  "video/mp4",
  "video/quicktime",
  "video/x-msvideo",
  "video/webm",
  "video/x-matroska",
  "video/mpeg",
  "video/3gpp",
] as const

// Supported file types (legacy - kept for backward compatibility)
export const SUPPORTED_IMAGE_TYPES = [
  "image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"
] as const

export const SUPPORTED_VIDEO_TYPES = [
  "video/mp4", "video/quicktime", "video/x-msvideo", "video/webm", "video/x-matroska"
] as const

export const ALLOWED_IMAGE_EXTENSIONS = /\.(jpg|jpeg|png|gif|webp)$/i
export const ALLOWED_VIDEO_EXTENSIONS = /\.(mp4|mov|avi|webm|mkv)$/i

// Platform character limits
export const PLATFORM_CHAR_LIMITS: Record<string, number> = {
  facebook: 63206,
  instagram: 2200,
  tiktok: 2200,
  youtube: 5000,
}

// File size limits (legacy - kept for backward compatibility)
export const MAX_IMAGE_SIZE = MAX_IMAGE_SIZE_BYTES
export const MAX_VIDEO_SIZE = MAX_VIDEO_SIZE_BYTES