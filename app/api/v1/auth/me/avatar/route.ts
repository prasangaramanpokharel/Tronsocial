import { NextRequest, NextResponse } from "next/server"
import { writeFile, mkdir } from "fs/promises"
import path from "path"
import { verifyToken, getTokenFromRequest, signToken } from "@/lib/auth"
import { queryOne, query } from "@/lib/db"
import { persistUserToken } from "@/lib/storage-auth"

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

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg"
  const filename = `${payload.sub}.${ext}`
  const dir = path.join(process.cwd(), "public", "uploads", "avatars")

  await mkdir(dir, { recursive: true })

  const buffer = Buffer.from(await file.arrayBuffer())
  await writeFile(path.join(dir, filename), buffer)

  const avatarUrl = `/uploads/avatars/${filename}`

  const user = await queryOne<{
    id: string
    email: string
    name: string
    role: "owner" | "admin" | "member"
  }>("SELECT id, email, name, role FROM users WHERE id = $1", [payload.sub])

  if (!user) return NextResponse.json({ message: "User not found" }, { status: 404 })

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
}
