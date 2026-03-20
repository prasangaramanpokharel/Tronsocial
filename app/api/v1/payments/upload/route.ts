import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { uploadToCloudinary } from "@/services/storage/cloudinary"

async function requireUser(request: NextRequest) {
  const token = getTokenFromRequest(request)
  if (!token) return null
  return verifyToken(token)
}

export async function POST(request: NextRequest) {
  const user = await requireUser(request)
  if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const form = await request.formData()
  const file = form.get("screenshot") as File | null

  if (!file || file.size === 0) {
    return NextResponse.json({ message: "screenshot file is required" }, { status: 400 })
  }

  const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"]
  if (!allowed.includes(file.type)) {
    return NextResponse.json({ message: "Only JPG, PNG, WebP, or GIF allowed" }, { status: 400 })
  }

  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ message: "File must be under 5MB" }, { status: 400 })
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const uploadResult = await uploadToCloudinary(
      buffer,
      file.type,
      file.name,
      user.sub,
      'payment_screenshot'
    )
    
    return NextResponse.json({ url: uploadResult.accessUrl }, { status: 201 })
  } catch (error) {
    return NextResponse.json({ 
      message: `Payment screenshot upload failed: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 })
  }
}
