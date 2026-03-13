import { NextRequest, NextResponse } from "next/server"
import { query } from "@/lib/db"
import { requireAdmin, isNextResponse } from "@/lib/admin-auth"

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const { searchParams } = new URL(request.url)
  const status = searchParams.get("status")

  const rows = await query<Record<string, unknown>>(`
    SELECT p.*,
           u.name  AS user_name,
           u.email AS user_email,
           s.name  AS plan_name,
           s.price AS plan_price,
           pm.name AS payment_method_name
    FROM payments p
    JOIN users u ON u.id = p.user_id
    JOIN subscriptions s ON s.id = p.subscription_id
    LEFT JOIN payment_methods pm ON pm.id = p.payment_method_id
    ${status ? "WHERE p.status = $1" : ""}
    ORDER BY p.created_at DESC
  `, status ? [status] : [])

  return NextResponse.json(rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    userName: r.user_name,
    userEmail: r.user_email,
    subscriptionId: r.subscription_id,
    planName: r.plan_name,
    planPrice: r.plan_price,
    paymentMethodId: r.payment_method_id,
    paymentMethodName: r.payment_method_name ?? null,
    txId: r.tx_id ?? null,
    amount: r.amount,
    image: r.image ?? null,
    status: r.status,
    reviewedBy: r.reviewed_by ?? null,
    reviewedAt: r.reviewed_at ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  })))
}
