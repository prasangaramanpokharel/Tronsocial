/**
 * Application constants - centralized configuration values
 */

// Graph API Configuration
export const GRAPH_API_VERSION = "v18.0"
export const GRAPH_API_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`

// Supported file types
export const SUPPORTED_IMAGE_TYPES = [
  "image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"
] as const

export const SUPPORTED_VIDEO_TYPES = [
  "video/mp4", "video/quicktime", "video/x-msvideo", "video/webm", "video/x-matroska"
] as const

export const ALLOWED_IMAGE_EXTENSIONS = /\.(jpg|jpeg|png|gif|webp)$/i
export const ALLOWED_VIDEO_EXTENSIONS = /\.(mp4|mov|avi|webm|mkv)$/i

// File size limits (in bytes)
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024 // 10MB
export const MAX_VIDEO_SIZE = 100 * 1024 * 1024 // 100MB