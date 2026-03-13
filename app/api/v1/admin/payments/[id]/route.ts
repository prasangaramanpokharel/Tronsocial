import { NextRequest, NextResponse } from "next/server"
import { query, queryOne } from "@/lib/db"
import { requireAdmin, isNextResponse } from "@/lib/admin-auth"

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const { id } = await params
  const body: { status: "pending" | "processing" | "approved" | "rejected" } = await request.json()

  if (!["pending", "processing", "approved", "rejected"].includes(body.status)) {
    return NextResponse.json({ message: "Invalid status" }, { status: 400 })
  }

  const payment = await queryOne<Record<string, unknown>>(
    `UPDATE payments
     SET status = $1, reviewed_by = $2, reviewed_at = NOW(), updated_at = NOW()
     WHERE id = $3
     RETURNING *`,
    [body.status, auth.sub, id]
  )

  if (!payment) return NextResponse.json({ message: "Not found" }, { status: 404 })

  if (body.status === "approved") {
    const existing = await queryOne<{ id: string }>(
      `SELECT id FROM subscription_enrollments WHERE user_id = $1`,
      [payment.user_id]
    )

    if (existing) {
      await query(
        `UPDATE subscription_enrollments
         SET subscription_id = $1, enrolled_at = NOW(), expires_at = NOW() + INTERVAL '30 days',
             is_active = TRUE, updated_at = NOW()
         WHERE user_id = $2`,
        [payment.subscription_id, payment.user_id]
      )
    } else {
      await query(
        `INSERT INTO subscription_enrollments (user_id, subscription_id, expires_at)
         VALUES ($1, $2, NOW() + INTERVAL '30 days')`,
        [payment.user_id, payment.subscription_id]
      )
    }
  }

  return NextResponse.json({ id: payment.id, status: payment.status })
}
