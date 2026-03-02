import { NextRequest, NextResponse } from "next/server"
import { writeFile, mkdir } from "fs/promises"
import { join } from "path"
import { existsSync } from "fs"

/**
 * Upload media file
 * POST /api/media/upload
 */
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File
    const accountId = formData.get("accountId") as string | null

    if (!file) {
      return NextResponse.json(
        { message: "No file provided" },
        { status: 400 }
      )
    }

    // Validate file type
    const allowedTypes = [
      "image/jpeg", "image/png", "image/gif", "image/webp",
      "video/mp4", "video/quicktime", "video/x-msvideo", "video/webm",
      "video/x-matroska", "video/mpeg", "video/3gpp",
    ]
    const allowedExts = /\.(jpg|jpeg|png|gif|webp|mp4|mov|avi|webm|mkv|mpeg|3gp)$/i
    const typeOk = allowedTypes.includes(file.type) || allowedExts.test(file.name)
    if (!typeOk) {
      return NextResponse.json(
        { message: "Invalid file type. Supported: JPG, PNG, GIF, WebP, MP4, MOV, AVI, WebM, MKV." },
        { status: 400 }
      )
    }

    // Validate file size (500MB max)
    const maxSize = 500 * 1024 * 1024 // 500MB
    if (file.size > maxSize) {
      return NextResponse.json(
        { message: "File size exceeds 500MB limit" },
        { status: 400 }
      )
    }

    // Create uploads directory if it doesn't exist
    const uploadDir = join(process.cwd(), "public", "uploads")
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true })
    }

    // Generate unique filename
    const timestamp = Date.now()
    const extension = file.name.split(".").pop()
    const filename = `${timestamp}_${accountId || "local"}.${extension}`
    const filepath = join(uploadDir, filename)

    // Convert file to buffer and save
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(filepath, buffer)

    // Return absolute URL — server-side fetch() in adapters (e.g. YouTubeAdapter) requires
    // a fully-qualified URL; a relative path like /uploads/... cannot be parsed by Node fetch.
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || `${request.nextUrl.protocol}//${request.nextUrl.host}`
    const url = `${appUrl}/uploads/${filename}`
    const mediaId = `media_${timestamp}`

    return NextResponse.json({
      url,
      mediaId,
      filename,
      size: file.size,
      type: file.type,
    })
  } catch (error) {
    console.error("Failed to upload media:", error)
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Failed to upload media",
      },
      { status: 500 }
    )
  }
}

// Configure max file size for Next.js
export const config = {
  api: {
    bodyParser: {
      sizeLimit: "500mb",
    },
  },
}
