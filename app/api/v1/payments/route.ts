import { NextRequest, NextResponse } from "next/server"
import { query, queryOne } from "@/lib/db"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"

async function requireUser(request: NextRequest) {
  const token = getTokenFromRequest(request)
  if (!token) return null
  return verifyToken(token)
}

async function tableExists(tableName: string): Promise<boolean> {
  const rows = await query<{ exists: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1) AS exists`,
    [tableName]
  )
  return rows[0]?.exists === true
}

export async function GET(request: NextRequest) {
  const user = await requireUser(request)
  if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  if (!(await tableExists("payments"))) return NextResponse.json([])

  const rows = await query<Record<string, unknown>>(`
    SELECT p.*,
           s.name AS plan_name,
           pm.name AS payment_method_name
    FROM payments p
    JOIN subscriptions s ON s.id = p.subscription_id
    LEFT JOIN payment_methods pm ON pm.id = p.payment_method_id
    WHERE p.user_id = $1
    ORDER BY p.created_at DESC
  `, [user.sub])

  return NextResponse.json(rows.map((r) => ({
    id: r.id,
    planName: r.plan_name,
    paymentMethodName: r.payment_method_name ?? null,
    txId: r.tx_id ?? null,
    amount: r.amount,
    image: r.image ?? null,
    status: r.status,
    createdAt: r.created_at,
  })))
}

export async function POST(request: NextRequest) {
  const user = await requireUser(request)
  if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  if (!(await tableExists("payments"))) {
    return NextResponse.json({ message: "Payment processing is not available yet." }, { status: 503 })
  }

  const body: {
    subscriptionId: string
    paymentMethodId: string
    txId?: string
    amount: number
    image?: string
  } = await request.json()

  if (!body.subscriptionId || !body.paymentMethodId || !body.amount) {
    return NextResponse.json({ message: "subscriptionId, paymentMethodId and amount are required" }, { status: 400 })
  }

  const sub = await queryOne<{ id: string }>(
    `SELECT id FROM subscriptions WHERE id = $1 AND is_active = TRUE`, [body.subscriptionId]
  )
  if (!sub) return NextResponse.json({ message: "Plan not found" }, { status: 404 })

  const pm = await queryOne<{ id: string }>(
    `SELECT id FROM payment_methods WHERE id = $1 AND status = 'active'`, [body.paymentMethodId]
  )
  if (!pm) return NextResponse.json({ message: "Payment method not found" }, { status: 404 })

  const pending = await queryOne<{ id: string }>(
    `SELECT id FROM payments WHERE user_id = $1 AND status IN ('pending','processing')`, [user.sub]
  )
  if (pending) {
    return NextResponse.json({ message: "You already have a pending payment. Please wait for it to be reviewed." }, { status: 409 })
  }

  const payment = await queryOne<Record<string, unknown>>(
    `INSERT INTO payments (user_id, subscription_id, payment_method_id, tx_id, amount, image)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      user.sub,
      body.subscriptionId,
      body.paymentMethodId,
      body.txId?.trim() || null,
      body.amount,
      body.image ?? null,
    ]
  )

  return NextResponse.json({ id: payment!.id, status: payment!.status }, { status: 201 })
}
