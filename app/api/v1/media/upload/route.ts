import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { 
  uploadToCloudinary, 
  ALLOWED_MIME_TYPES, 
  MAX_FILE_SIZE_BYTES 
} from "@/services/storage/cloudinary"

export async function POST(request: NextRequest) {
  // Authenticate user
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  try {
    const formData = await request.formData()
    const file = formData.get("file") as File
    const platform = (formData.get("platform") as string) || 'general'
    const accountId = formData.get("accountId") as string | null

    if (!file) {
      return NextResponse.json(
        { message: "No file provided" },
        { status: 400 }
      )
    }

    // Validate file type
    const allowedExts = /\.(jpg|jpeg|png|gif|webp|avif|mp4|mov|avi|webm|mkv|mpeg|3gp)$/i
    const typeOk = (ALLOWED_MIME_TYPES as readonly string[]).includes(file.type) || allowedExts.test(file.name)
    if (!typeOk) {
      return NextResponse.json(
        { 
          message: "Invalid file type. Supported: JPG, PNG, GIF, WebP, AVIF, MP4, MOV, AVI, WebM, MKV, MPEG, 3GP",
          allowedTypes: ALLOWED_MIME_TYPES
        },
        { status: 400 }
      )
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE_BYTES) {
      const maxSizeMB = Math.round(MAX_FILE_SIZE_BYTES / (1024 * 1024))
      const fileSizeMB = Math.round(file.size / (1024 * 1024) * 10) / 10
      return NextResponse.json(
        { 
          message: `File "${file.name}" is too large (${fileSizeMB}MB). Maximum allowed: ${maxSizeMB}MB`,
          maxSize: MAX_FILE_SIZE_BYTES,
          receivedSize: file.size,
          maxSizeMB,
          fileSizeMB
        },
        { status: 413 } // 413 Payload Too Large
      )
    }

    // Convert file to buffer
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    // Upload to Cloudinary with secure folder structure
    const result = await uploadToCloudinary(
      buffer,
      file.type,
      file.name,
      payload.sub, // userId from JWT
      platform
    )

    return NextResponse.json({
      success: true,
      file: {
        id: result.cloudinaryId,
        url: result.accessUrl, // Secure API endpoint for app usage
        publicUrl: result.publicAccessUrl, // Public API endpoint for social platforms
        secureUrl: result.secureUrl, // Direct Cloudinary URL (for internal use)
        filename: file.name,
        size: result.size,
        type: file.type,
        format: result.format,
        platform,
        userId: payload.sub,
      },
      // Legacy compatibility
      url: result.accessUrl,
      publicUrl: result.publicAccessUrl,
      mediaId: `cloudinary_${result.cloudinaryId.replace(/[^a-zA-Z0-9]/g, '_')}`,
      filename: file.name,
      size: result.size,
      type: file.type,
    })
  } catch (error) {
    console.error('Media upload error:', error)
    return NextResponse.json(
      { 
        message: error instanceof Error ? error.message : "Failed to upload media",
        error: process.env.NODE_ENV === 'development' ? error : undefined
      },
      { status: 500 }
    )
  }
}
