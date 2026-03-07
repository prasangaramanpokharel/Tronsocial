import { NextRequest, NextResponse } from "next/server"
import { query, queryOne } from "@/lib/db"
import { requireAdmin, isNextResponse } from "@/lib/admin-auth"
import bcrypt from "bcryptjs"

// ── PATCH /api/v1/admin/users/[id] ──────────────────────────────────────────
// Allows admins to change a user's role, subscription enrollment, or password.

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const { id } = await params
  const body: { role?: string; subscriptionId?: string | null; password?: string } = await request.json()

  const user = await queryOne<{ id: string; role: string }>(
    "SELECT id, role FROM users WHERE id = $1",
    [id]
  )
  if (!user) return NextResponse.json({ message: "User not found" }, { status: 404 })

  if (body.role !== undefined) {
    const validRoles = ["owner", "admin", "member"]
    if (!validRoles.includes(body.role)) {
      return NextResponse.json({ message: "Invalid role" }, { status: 400 })
    }
    await query("UPDATE users SET role = $1, updated_at = NOW() WHERE id = $2", [body.role, id])
  }

  if (body.subscriptionId !== undefined) {
    if (body.subscriptionId === null) {
      // Remove enrollment
      await query(
        "UPDATE subscription_enrollments SET is_active = FALSE, updated_at = NOW() WHERE user_id = $1",
        [id]
      )
    } else {
      // Upsert enrollment
      await query(
        `INSERT INTO subscription_enrollments (user_id, subscription_id, is_active)
         VALUES ($1, $2, TRUE)
         ON CONFLICT (user_id)
         DO UPDATE SET subscription_id = $2, is_active = TRUE, updated_at = NOW()`,
        [id, body.subscriptionId]
      )
    }
  }

  if (body.password !== undefined) {
    if (body.password.length < 8) {
      return NextResponse.json({ message: "Password must be at least 8 characters" }, { status: 400 })
    }
    const hash = await bcrypt.hash(body.password, 12)
    await query("UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2", [hash, id])
  }

  const updated = await queryOne<Record<string, unknown>>(
    `SELECT u.id, u.email, u.name, u.avatar_url, u.role, u.created_at,
       s.id AS subscription_id, s.name AS subscription_name, s.price AS subscription_price
     FROM users u
     LEFT JOIN subscription_enrollments se ON se.user_id = u.id AND se.is_active = TRUE
     LEFT JOIN subscriptions s ON s.id = se.subscription_id
     WHERE u.id = $1`,
    [id]
  )

  return NextResponse.json({
    id: updated!.id,
    email: updated!.email,
    name: updated!.name,
    avatarUrl: updated!.avatar_url,
    role: updated!.role,
    createdAt: (updated!.created_at as Date).toISOString(),
    subscription: updated!.subscription_name
      ? { id: updated!.subscription_id, name: updated!.subscription_name, price: Number(updated!.subscription_price) }
      : null,
  })
}

// ── DELETE /api/v1/admin/users/[id] ─────────────────────────────────────────

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const { id } = await params

  // Prevent self-deletion
  if (auth.sub === id) {
    return NextResponse.json({ message: "You cannot delete your own account via admin" }, { status: 400 })
  }

  await query("DELETE FROM users WHERE id = $1", [id])
  return new NextResponse(null, { status: 204 })
}
