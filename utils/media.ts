
import { makeAbsoluteUrl } from './url'

/**
 * Get public media URL for social platform usage
 */
export function getPublicMediaUrl(mediaUrl: string): string {
  if (!mediaUrl) return mediaUrl
  
  // If it's already an absolute URL, return as-is
  if (/^https?:\/\//i.test(mediaUrl)) return mediaUrl
  
  // Convert secure media URLs to public media URLs for social platforms
  if (mediaUrl.includes('/api/v1/media/secure/')) {
    return mediaUrl.replace('/api/v1/media/secure/', '/api/v1/media/public/')
  }
  
  // For other relative URLs, make them absolute
  return makeAbsoluteUrl(mediaUrl)
}

/**
 * Fetch media buffer from URL (supports both secure and public URLs)
 */
export async function fetchMediaBuffer(mediaUrl: string): Promise<ArrayBuffer> {
  try {
    // For social platform integration, use public URLs
    const publicUrl = getPublicMediaUrl(mediaUrl)
    const fullUrl = makeAbsoluteUrl(publicUrl)
    
    const response = await fetch(fullUrl)
    if (!response.ok) {
      throw new Error(`Failed to fetch media (${response.status}): ${response.statusText}`)
    }
    return await response.arrayBuffer()
  } catch (error) {
    throw new Error(`Failed to fetch media from ${mediaUrl}: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Get filename from URL for form data
 */
export function getFilenameFromUrl(url: string): string {
  try {
    const publicUrl = getPublicMediaUrl(url)
    const fullUrl = makeAbsoluteUrl(publicUrl)
    const urlPath = new URL(fullUrl).pathname
    return urlPath.split('/').pop() || 'media'
  } catch {
    const filename = url.split('/').pop() || 'media'
    return filename.split('?')[0]
  }
}

/**
 * Determine if URL is a video based on extension or content type
 */
export function isVideoUrl(url: string): boolean {
  const videoExtensions = /\.(mp4|mov|avi|mkv|webm|mpeg|3gp)$/i
  return videoExtensions.test(url)
}

/**
 * Get appropriate MIME type from file extension
 */
export function getMimeTypeFromUrl(url: string): string {
  const ext = url.split('.').pop()?.toLowerCase()
  
  const mimeTypes: Record<string, string> = {
    // Images
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'webp': 'image/webp',
    'avif': 'image/avif',
    
    // Videos
    'mp4': 'video/mp4',
    'mov': 'video/quicktime',
    'avi': 'video/x-msvideo',
    'webm': 'video/webm',
    'mkv': 'video/x-matroska',
    'mpeg': 'video/mpeg',
    '3gp': 'video/3gpp',
  }
  
  return mimeTypes[ext || ''] || 'application/octet-stream'
}