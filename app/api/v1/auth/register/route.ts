import { NextRequest, NextResponse } from "next/server"
import { queryOne } from "@/lib/db"
import pool from "@/lib/db"
import { hashPassword, signToken } from "@/lib/auth"
import { sendWelcomeEmail } from "@/lib/email"
import { persistUserToken, ensureStorageKey } from "@/lib/storage/auth"
import { config } from "@/lib/config"

export async function POST(request: NextRequest) {
  try {
    const { name, email, password } = await request.json()

    if (!name || !email || !password) {
      return NextResponse.json({ message: "Name, email, and password are required" }, { status: 400 })
    }

    if (password.length < 8) {
      return NextResponse.json({ message: "Password must be at least 8 characters" }, { status: 400 })
    }

    const existing = await queryOne("SELECT id FROM users WHERE email = $1", [email.toLowerCase()])
    if (existing) {
      return NextResponse.json({ message: "An account with this email already exists" }, { status: 409 })
    }

    const passwordHash = await hashPassword(password)

    const client = await pool.connect()
    let user!: { id: string; email: string; name: string; avatar_url: string | null; role: "owner" | "admin" | "member" }
    let token!: string
    try {
      await client.query("BEGIN")

      const result = await client.query<typeof user>(
        "INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, $3, 'owner') RETURNING id, email, name, avatar_url, role",
        [email.toLowerCase(), name, passwordHash]
      )
      user = result.rows[0]

      token = await signToken({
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

      await client.query("COMMIT")
    } catch (err) {
      await client.query("ROLLBACK")
      throw err
    } finally {
      client.release()
    }

    try {
      await sendWelcomeEmail(user.email, user.name)
    } catch {}

    const response = NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          avatarUrl: user.avatar_url,
          role: user.role,
        },
      },
      { status: 201 }
    )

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
