import { v2 as cloudinary } from 'cloudinary'
import crypto from 'crypto'
import { getBaseUrl } from '@/utils/url'
import { ALLOWED_MIME_TYPES as ALLOWED_MIME_TYPES_DEFAULT, MAX_FILE_SIZE_BYTES as MAX_FILE_SIZE_BYTES_DEFAULT } from '@/lib/constants'

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
})

// Re-export constants from lib/constants (with some Cloudinary-specific additions)
export const ALLOWED_MIME_TYPES = ALLOWED_MIME_TYPES_DEFAULT
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_BYTES_DEFAULT

/**
 * Generate a unique security key for a user
 * This prevents direct URL guessing and adds security
 */
export function generateUserSecurityKey(userId: string): string {
  const secret = process.env.JWT_SECRET || 'fallback-secret'
  return crypto
    .createHash('sha256')
    .update(`${userId}_${secret}_smmassistant`)
    .digest('hex')
    .substring(0, 16) // Use first 16 chars for shorter URLs
}

/**
 * Build secure folder path with multiple security layers
 * Format: smmassistant/{userId}/{securityKey}/{platform}/{date}/
 */
export function buildSecureCloudinaryPath(
  userId: string,
  platform: string,
  filename: string
): string {
  const securityKey = generateUserSecurityKey(userId)
  const date = new Date().toISOString().split('T')[0] // YYYY-MM-DD
  const sanitizedPlatform = platform.toLowerCase().replace(/[^a-z0-9]/g, '')
  
  // Clean filename
  const ext = filename.split('.').pop()?.toLowerCase() || 'unknown'
  const timestamp = Date.now()
  const randomId = Math.random().toString(36).substring(2, 8)
  const cleanFilename = `${timestamp}_${randomId}.${ext}`
  
  return `smmassistant/${userId}/${securityKey}/${sanitizedPlatform}/${date}/${cleanFilename}`
}

/**
 * Validate if user can access a specific cloudinary path
 */
export function validateUserAccess(userId: string, cloudinaryPath: string): boolean {
  const expectedSecurityKey = generateUserSecurityKey(userId)
  const pathParts = cloudinaryPath.split('/')
  
  // Expected format: smmassistant/{userId}/{securityKey}/{platform}/{date}/{filename}
  if (pathParts.length !== 6) return false
  if (pathParts[0] !== 'smmassistant') return false
  if (pathParts[1] !== userId) return false
  if (pathParts[2] !== expectedSecurityKey) return false
  
  return true
}

export interface CloudinaryUploadResult {
  public_id: string
  secure_url: string
  url: string
  bytes: number
  format: string
  resource_type: string
  created_at: string
}

export interface SecureUploadResult {
  cloudinaryId: string
  secureUrl: string
  publicUrl: string
  size: number
  format: string
  path: string
  accessUrl: string // Our secure API endpoint
  publicAccessUrl: string // Our public API endpoint for social platforms
}

interface CloudinaryResource {
  public_id: string
  secure_url: string
  bytes: number
  format: string
  created_at: string
}

/**
 * Upload file to Cloudinary with secure folder structure
 */
export async function uploadToCloudinary(
  buffer: Buffer,
  mimeType: string,
  filename: string,
  userId: string,
  platform: string = 'general'
): Promise<SecureUploadResult> {
  // Validate file type - check both MIME type and extension
  const allowedExts = /\.(jpg|jpeg|png|gif|webp|avif|mp4|mov|avi|webm|mkv|mpeg|3gp)$/i
  const isValidMimeType = (ALLOWED_MIME_TYPES as readonly string[]).includes(mimeType)
  const isValidExtension = allowedExts.test(filename)
  
  if (!isValidMimeType && !isValidExtension) {
    throw new Error(`Invalid file type: ${mimeType} (filename: ${filename})`)
  }

  // Validate file size
  if (buffer.length > MAX_FILE_SIZE_BYTES) {
    throw new Error(`File too large: ${buffer.length} bytes (max: ${MAX_FILE_SIZE_BYTES})`)
  }

  // Build secure path
  const securePath = buildSecureCloudinaryPath(userId, platform, filename)
  
  try {
    // Determine resource type based on both MIME type and extension
    const videoExtensions = /\.(mp4|mov|avi|webm|mkv|mpeg|3gp)$/i
    const isVideo = mimeType.startsWith('video/') || videoExtensions.test(filename)
    const resourceType = isVideo ? 'video' : 'image'
    
    // Upload to Cloudinary
    const result = await new Promise<CloudinaryUploadResult>((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        {
          public_id: securePath,
          resource_type: resourceType,
          folder: '', // We're using full path in public_id
          use_filename: false,
          unique_filename: false,
          overwrite: false,
          // Security settings
          type: 'upload',
          access_mode: 'public', // We control access via our API
          // Optimization
          quality: 'auto:good',
          fetch_format: 'auto',
        },
        (error, result) => {
          if (error) {
            reject(error)
          } else if (result) {
            resolve(result as CloudinaryUploadResult)
          } else {
            reject(new Error('No result from Cloudinary'))
          }
        }
      ).end(buffer)
    })

    // Return secure result
    return {
      cloudinaryId: result.public_id,
      secureUrl: result.secure_url,
      publicUrl: result.url,
      size: result.bytes,
      format: result.format,
      path: securePath,
      accessUrl: `${getBaseUrl()}/api/v1/media/secure/${encodeURIComponent(result.public_id)}`,
      publicAccessUrl: `${getBaseUrl()}/api/v1/media/public/${encodeURIComponent(result.public_id)}`
    }
  } catch (error) {
    throw new Error(`Cloudinary upload failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Generate signed URL with expiration for secure access
 */
export function generateSignedUrl(
  cloudinaryId: string,
  userId: string,
  expirationMinutes: number = 60
): string {
  // Special case: payment QR codes should be accessible to all authenticated users
  const isPaymentQR = cloudinaryId.includes('/admin/') && cloudinaryId.includes('/payment')
  
  // Validate user can access this resource
  if (!isPaymentQR && !validateUserAccess(userId, cloudinaryId)) {
    throw new Error('Access denied: Invalid user permissions')
  }

  const timestamp = Math.floor(Date.now() / 1000) + (expirationMinutes * 60)
  
  try {
    return cloudinary.utils.private_download_url(cloudinaryId, 'image', {
      expires_at: timestamp,
    })
  } catch (error) {
    // Fallback to regular URL if signing fails
    return cloudinary.url(cloudinaryId, {
      secure: true,
      sign_url: true,
    })
  }
}

/**
 * Delete file from Cloudinary
 */
export async function deleteFromCloudinary(
  cloudinaryId: string,
  userId: string
): Promise<void> {
  // Validate user can delete this resource
  if (!validateUserAccess(userId, cloudinaryId)) {
    throw new Error('Access denied: Cannot delete this resource')
  }

  try {
    await cloudinary.uploader.destroy(cloudinaryId)
  } catch (error) {
    throw new Error(`Failed to delete from Cloudinary: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * List user's media files with pagination
 */
export async function listUserMedia(
  userId: string,
  platform?: string,
  limit: number = 50,
  nextCursor?: string
): Promise<{
  resources: Array<{
    cloudinaryId: string
    secureUrl: string
    size: number
    format: string
    createdAt: string
    accessUrl: string
  }>
  nextCursor?: string
}> {
  const securityKey = generateUserSecurityKey(userId)
  const prefix = platform 
    ? `smmassistant/${userId}/${securityKey}/${platform.toLowerCase()}`
    : `smmassistant/${userId}/${securityKey}`

  try {
    const result = await cloudinary.search
      .expression(`folder:${prefix}/*`)
      .sort_by('created_at', 'desc')
      .max_results(limit)
      .next_cursor(nextCursor || undefined)
      .execute()

    const resources = result.resources.map((resource: CloudinaryResource) => ({
      cloudinaryId: resource.public_id,
      secureUrl: resource.secure_url,
      size: resource.bytes,
      format: resource.format,
      createdAt: resource.created_at,
      accessUrl: `${getBaseUrl()}/api/v1/media/secure/${encodeURIComponent(resource.public_id)}`
    }))

    return {
      resources,
      nextCursor: result.next_cursor
    }
  } catch (error) {
    throw new Error(`Failed to list media: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Get optimized URL for different use cases
 */
export function getOptimizedUrl(
  cloudinaryId: string,
  options: {
    width?: number
    height?: number
    quality?: string
    format?: string
  } = {}
): string {
  return cloudinary.url(cloudinaryId, {
    secure: true,
    quality: options.quality || 'auto:good',
    width: options.width,
    height: options.height,
    crop: options.width || options.height ? 'fill' : undefined,
    format: options.format || 'auto',
    fetch_format: 'auto',
  })
}

/**
 * Validate Cloudinary ID format
 */
export function validateCloudinaryId(cloudinaryId: string): boolean {
  if (!cloudinaryId || typeof cloudinaryId !== 'string') return false
  
  // Check basic format - should contain smmassistant prefix and valid characters
  const isValidFormat = /^smmassistant\/[a-zA-Z0-9_\-\/]+$/.test(cloudinaryId)
  if (!isValidFormat) return false
  
  // Check path structure: smmassistant/{userId}/{securityKey}/{platform}/{date}/{filename}
  const parts = cloudinaryId.split('/')
  return parts.length >= 4 && parts[0] === 'smmassistant'
}