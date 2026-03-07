import { NextRequest, NextResponse } from "next/server"
import { query, queryOne } from "@/lib/db"
import { requireAdmin, isNextResponse } from "@/lib/admin-auth"

// ── GET /api/v1/admin/users ──────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const { searchParams } = new URL(request.url)
  const page = Math.max(1, Number(searchParams.get("page") ?? "1"))
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") ?? "20")))
  const offset = (page - 1) * limit
  const search = searchParams.get("q")?.trim() ?? ""

  const conditions: string[] = []
  const params: unknown[] = []
  let idx = 1

  if (search) {
    conditions.push(`(u.name ILIKE $${idx} OR u.email ILIKE $${idx})`)
    params.push(`%${search}%`)
    idx++
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : ""

  const rows = await query<{
    id: string
    email: string
    name: string
    avatar_url: string | null
    role: string
    created_at: Date
    subscription_id: string | null
    subscription_name: string | null
    subscription_price: number | null
  }>(
    `SELECT
       u.id, u.email, u.name, u.avatar_url, u.role, u.created_at,
       s.id    AS subscription_id,
       s.name  AS subscription_name,
       s.price AS subscription_price
     FROM users u
     LEFT JOIN subscription_enrollments se ON se.user_id = u.id AND se.is_active = TRUE
     LEFT JOIN subscriptions s ON s.id = se.subscription_id
     ${where}
     ORDER BY u.created_at DESC
     LIMIT $${idx++} OFFSET $${idx++}`,
    [...params, limit, offset]
  )

  const countRow = await queryOne<{ count: string }>(
    `SELECT COUNT(*) AS count FROM users u ${where}`,
    params
  )

  const users = rows.map((r) => ({
    id: r.id,
    email: r.email,
    name: r.name,
    avatarUrl: r.avatar_url,
    role: r.role,
    createdAt: r.created_at.toISOString(),
    subscription: r.subscription_name
      ? { id: r.subscription_id, name: r.subscription_name, price: Number(r.subscription_price) }
      : null,
  }))

  return NextResponse.json({
    users,
    total: Number(countRow?.count ?? 0),
    page,
    limit,
  })
}
