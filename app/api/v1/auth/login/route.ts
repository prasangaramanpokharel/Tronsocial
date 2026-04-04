import { NextRequest, NextResponse } from "next/server"
import { queryOne } from "@/lib/db"
import { comparePassword, signToken } from "@/lib/auth"
import { persistUserToken, ensureStorageKey } from "@/lib/storage/auth"
import { config } from "@/lib/config"

export async function POST(request: NextRequest) {
  try {
    const { email, password } = await request.json()

    if (!email || !password) {
      return NextResponse.json({ message: "Email and password are required" }, { status: 400 })
    }

    const user = await queryOne<{
      id: string
      email: string
      name: string
      avatar_url: string | null
      role: "owner" | "admin" | "member"
      password_hash: string
    }>("SELECT id, email, name, avatar_url, role, password_hash FROM users WHERE email = $1", [email.toLowerCase()])

    if (!user) {
      return NextResponse.json({ message: "Invalid email or password" }, { status: 401 })
    }

    const valid = await comparePassword(password, user.password_hash)
    if (!valid) {
      return NextResponse.json({ message: "Invalid email or password" }, { status: 401 })
    }

    const token = await signToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      avatarUrl: user.avatar_url ?? undefined,
    })

    await Promise.all([
      persistUserToken(user.id, token),
      ensureStorageKey(user.id),
    ])

    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatar_url,
        role: user.role,
      },
    })

    response.cookies.set("auth_token", token, {
      httpOnly: true,
      secure: config.app.isProduction,
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    })

    return response
  } catch {
    return NextResponse.json(
      { message: "An unexpected error occurred. Please try again." },
      { status: 500 }
    )
  }
}
