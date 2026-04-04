import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest, signToken, comparePassword, hashPassword } from "@/lib/auth"
import { queryOne, query } from "@/lib/db"
import { persistUserToken } from "@/lib/storage/auth"
import { config } from "@/lib/config"

export async function GET(request: NextRequest) {
  try {
    const token = getTokenFromRequest(request)
    if (!token) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

    const payload = await verifyToken(token)
    if (!payload) return NextResponse.json({ message: "Invalid or expired token" }, { status: 401 })

    const user = await queryOne<{
      id: string
      email: string
      name: string
      avatar_url: string | null
      role: "owner" | "admin" | "member"
      created_at: string
    }>("SELECT id, email, name, avatar_url, role, created_at FROM users WHERE id = $1", [payload.sub])

    if (!user) return NextResponse.json({ message: "User not found" }, { status: 404 })

    return NextResponse.json({
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatar_url,
      role: user.role,
      createdAt: user.created_at,
    })
  } catch {
    return NextResponse.json({ message: "Internal server error" }, { status: 500 })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const token = getTokenFromRequest(request)
    const payload = token ? await verifyToken(token) : null
    if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

    const body: { name?: string; avatarUrl?: string; currentPassword?: string; newPassword?: string } = await request.json()

    const user = await queryOne<{
      id: string
      email: string
      name: string
      avatar_url: string | null
      role: "owner" | "admin" | "member"
      password_hash: string
    }>("SELECT id, email, name, avatar_url, role, password_hash FROM users WHERE id = $1", [payload.sub])

    if (!user) return NextResponse.json({ message: "User not found" }, { status: 404 })

    if (body.currentPassword && body.newPassword) {
      const valid = await comparePassword(body.currentPassword, user.password_hash)
      if (!valid) return NextResponse.json({ message: "Current password is incorrect" }, { status: 400 })
      const newHash = await hashPassword(body.newPassword)
      await query("UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2", [newHash, user.id])
    }

    const newName = body.name?.trim() || user.name
    const newAvatarUrl = body.avatarUrl !== undefined ? body.avatarUrl : user.avatar_url

    await query(
      "UPDATE users SET name = $1, avatar_url = $2, updated_at = NOW() WHERE id = $3",
      [newName, newAvatarUrl, user.id]
    )

    const newToken = await signToken({
      sub: user.id,
      email: user.email,
      name: newName,
      role: user.role,
      avatarUrl: newAvatarUrl ?? undefined,
    })

    await persistUserToken(user.id, newToken)

    const response = NextResponse.json({
      id: user.id,
      email: user.email,
      name: newName,
      avatarUrl: newAvatarUrl,
      role: user.role,
    })

    response.cookies.set("auth_token", newToken, {
      httpOnly: true,
      secure: config.app.isProduction,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    })

    return response
  } catch {
    return NextResponse.json({ message: "An unexpected error occurred. Please try again." }, { status: 500 })
  }
}
