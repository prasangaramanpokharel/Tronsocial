import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest, signToken } from "@/lib/auth"
import { queryOne, query } from "@/lib/db"
import { persistUserToken } from "@/lib/storage/auth"
import { uploadToCloudinary, deleteFromCloudinary, validateUserAccess } from "@/services/storage/cloudinary"

export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const formData = await request.formData()
  const file = formData.get("avatar")

  if (!file || typeof file === "string") {
    return NextResponse.json({ message: "No file provided" }, { status: 400 })
  }

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"]
  if (!allowedTypes.includes(file.type)) {
    return NextResponse.json({ message: "Only JPG, PNG, or WebP files are allowed" }, { status: 400 })
  }

  if (file.size > 2 * 1024 * 1024) {
    return NextResponse.json({ message: "File must be under 2MB" }, { status: 400 })
  }

  // Get current user to check for existing avatar
  const user = await queryOne<{
    id: string
    email: string
    name: string
    role: "owner" | "admin" | "member"
    avatar_url: string | null
  }>("SELECT id, email, name, role, avatar_url FROM users WHERE id = $1", [payload.sub])

  if (!user) return NextResponse.json({ message: "User not found" }, { status: 404 })

  // Delete old avatar if it exists and is a Cloudinary URL
  if (user.avatar_url && (user.avatar_url.includes('/api/v1/media/secure/') || user.avatar_url.includes('res.cloudinary.com'))) {
    try {
      let cloudinaryId: string
      if (user.avatar_url.includes('/api/v1/media/secure/')) {
        // Old format: API URL
        cloudinaryId = decodeURIComponent(user.avatar_url.split('/api/v1/media/secure/')[1])
      } else {
        // New format: Direct Cloudinary URL - extract public_id
        const matches = user.avatar_url.match(/\/([^\/]+)\/([^\/\.]+)/)
        if (matches) {
          cloudinaryId = matches[2]
        } else {
          throw new Error('Unable to extract Cloudinary public_id')
        }
      }
      
      if (validateUserAccess(user.id, cloudinaryId)) {
        await deleteFromCloudinary(cloudinaryId, user.id)
      }
    } catch (error) {
      // Continue with upload even if deletion fails
      console.warn('Failed to delete old avatar:', error)
    }
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const uploadResult = await uploadToCloudinary(
      buffer,
      file.type,
      file.name,
      user.id,
      'avatar'
    )
    // Use direct Cloudinary URL for avatars to avoid Next.js Image optimization issues
    const avatarUrl = uploadResult.secureUrl

    await query(
      "UPDATE users SET avatar_url = $1, updated_at = NOW() WHERE id = $2",
      [avatarUrl, user.id]
    )

    const newToken = await signToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      avatarUrl,
    })

    await persistUserToken(user.id, newToken)

    const response = NextResponse.json({ avatarUrl })

    response.cookies.set("auth_token", newToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    })

    return response
  } catch (error) {
    return NextResponse.json({ 
      message: `Avatar upload failed: ${error instanceof Error ? error.message : 'Unknown error'}` 
    }, { status: 500 })
  }
}
