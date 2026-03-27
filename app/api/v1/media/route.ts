import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { 
  listUserMedia, 
  deleteFromCloudinary 
} from "@/services/storage/cloudinary"

// GET /api/v1/media - List user's media files
export async function GET(request: NextRequest) {
  try {
    // Authenticate user
    const token = getTokenFromRequest(request)
    const payload = token ? await verifyToken(token) : null
    if (!payload) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const platform = searchParams.get('platform') || undefined
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100)
    const cursor = searchParams.get('cursor') || undefined

    const result = await listUserMedia(payload.sub, platform, limit, cursor)

    return NextResponse.json({
      success: true,
      media: result.resources,
      nextCursor: result.nextCursor,
      platform,
      limit,
      userId: payload.sub
    })
  } catch (error) {
    console.error('List media error:', error)
    return NextResponse.json(
      { 
        message: error instanceof Error ? error.message : "Failed to list media",
        error: process.env.NODE_ENV === 'development' ? error : undefined
      },
      { status: 500 }
    )
  }
}

// DELETE /api/v1/media - Delete media file
export async function DELETE(request: NextRequest) {
  try {
    // Authenticate user
    const token = getTokenFromRequest(request)
    const payload = token ? await verifyToken(token) : null
    if (!payload) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
    }

    const { cloudinaryId } = await request.json()
    if (!cloudinaryId) {
      return NextResponse.json({ message: "cloudinaryId is required" }, { status: 400 })
    }

    await deleteFromCloudinary(cloudinaryId, payload.sub)

    return NextResponse.json({
      success: true,
      message: "Media file deleted successfully",
      cloudinaryId
    })
  } catch (error) {
    console.error('Delete media error:', error)
    return NextResponse.json(
      { 
        message: error instanceof Error ? error.message : "Failed to delete media",
        error: process.env.NODE_ENV === 'development' ? error : undefined
      },
      { status: 500 }
    )
  }
}