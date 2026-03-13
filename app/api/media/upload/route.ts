import { NextRequest, NextResponse } from "next/server"
import { writeFile, mkdir } from "fs/promises"
import { join } from "path"
import { existsSync } from "fs"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"

export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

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

    const maxSize = 500 * 1024 * 1024
    if (file.size > maxSize) {
      return NextResponse.json(
        { message: "File size exceeds 500MB limit" },
        { status: 400 }
      )
    }

    const uploadDir = join(process.cwd(), "public", "uploads")
    if (!existsSync(uploadDir)) {
      await mkdir(uploadDir, { recursive: true })
    }

    const timestamp = Date.now()
    const random = Math.random().toString(36).slice(2, 8)
    const extension = file.name.split(".").pop()
    const filename = `${timestamp}_${random}_${accountId || "local"}.${extension}`
    const filepath = join(uploadDir, filename)

    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)
    await writeFile(filepath, buffer)

    const appUrl = process.env.NEXT_PUBLIC_APP_URL
    if (!appUrl) throw new Error("NEXT_PUBLIC_APP_URL is not configured")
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
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Failed to upload media" },
      { status: 500 }
    )
  }
}

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "500mb",
    },
  },
}
