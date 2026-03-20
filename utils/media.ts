import { readFile } from "fs/promises"
import { join } from "path"

/**
 * Fetch media buffer from URL (supports both local uploads and Cloudinary URLs)
 */
export async function fetchMediaBuffer(mediaUrl: string): Promise<ArrayBuffer> {
  try {
    // Check if it's a local upload URL
    if (mediaUrl.includes('/api/v1/uploads/')) {
      // Extract filename from local upload URL
      const filename = mediaUrl.split('/').pop()!
      const filePath = join(process.cwd(), "public", "uploads", filename)
      const buffer = await readFile(filePath)
      return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
    }
    
    // Check if it's a Cloudinary URL or external URL
    if (mediaUrl.startsWith('http')) {
      const response = await fetch(mediaUrl)
      if (!response.ok) {
        throw new Error(`Failed to fetch media: ${response.statusText}`)
      }
      return await response.arrayBuffer()
    }
    
    // Assume it's a relative path to local uploads
    const filePath = join(process.cwd(), "public", "uploads", mediaUrl)
    const buffer = await readFile(filePath)
    return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
  } catch (error) {
    throw new Error(`Failed to fetch media from ${mediaUrl}: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Get filename from URL for form data
 */
export function getFilenameFromUrl(url: string): string {
  try {
    const urlPath = new URL(url).pathname
    return urlPath.split('/').pop() || 'media'
  } catch {
    // If URL parsing fails, extract from string
    return url.split('/').pop() || 'media'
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