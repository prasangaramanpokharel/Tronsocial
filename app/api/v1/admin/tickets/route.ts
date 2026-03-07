import { NextRequest, NextResponse } from "next/server"
import { query, queryOne } from "@/lib/db"
import { requireAdmin, isNextResponse } from "@/lib/admin-auth"
import { getTokenFromRequest, verifyToken } from "@/lib/auth"
import { CreateTicketPayload, Ticket, TicketStatus, TicketType } from "@/types/subscription"

function rowToTicket(r: Record<string, unknown>): Ticket {
  return {
    id: r.id as string,
    userId: r.user_id as string,
    issue: r.issue as string,
    type: r.type as TicketType,
    status: r.status as TicketStatus,
    response: (r.response as string) ?? null,
    respondedBy: (r.responded_by as string) ?? null,
    respondedAt: r.responded_at ? (r.responded_at as Date).toISOString() : null,
    createdAt: (r.created_at as Date).toISOString(),
    updatedAt: (r.updated_at as Date).toISOString(),
    userName: (r.user_name as string) ?? undefined,
    userEmail: (r.user_email as string) ?? undefined,
  }
}

// ── GET /api/v1/admin/tickets ────────────────────────────────────────────────
// Admins get all tickets with joins. Users get only their own.

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  if (!token) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const payload = await verifyToken(token)
  if (!payload) return NextResponse.json({ message: "Invalid token" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const status = searchParams.get("status")
  const type = searchParams.get("type")
  const page = Math.max(1, Number(searchParams.get("page") ?? "1"))
  const limit = Math.min(100, Math.max(1, Number(searchParams.get("limit") ?? "20")))
  const offset = (page - 1) * limit

  const isAdmin = payload.role === "admin" || payload.role === "owner"

  const conditions: string[] = []
  const params: unknown[] = []
  let idx = 1

  if (!isAdmin) {
    conditions.push(`t.user_id = $${idx++}`)
    params.push(payload.sub)
  }
  if (status) {
    conditions.push(`t.status = $${idx++}`)
    params.push(status)
  }
  if (type) {
    conditions.push(`t.type = $${idx++}`)
    params.push(type)
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : ""

  const rows = await query<Record<string, unknown>>(
    `SELECT t.*,
       u.name  AS user_name,
       u.email AS user_email
     FROM tickets t
     LEFT JOIN users u ON u.id = t.user_id
     ${where}
     ORDER BY t.created_at DESC
     LIMIT $${idx++} OFFSET $${idx++}`,
    [...params, limit, offset]
  )

  const countRow = await queryOne<{ count: string }>(
    `SELECT COUNT(*) AS count FROM tickets t ${where}`,
    params
  )

  return NextResponse.json({
    tickets: rows.map(rowToTicket),
    total: Number(countRow?.count ?? 0),
    page,
    limit,
  })
}

// ── POST /api/v1/admin/tickets ───────────────────────────────────────────────
// Any authenticated user can open a ticket.

export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  if (!token) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const payload = await verifyToken(token)
  if (!payload) return NextResponse.json({ message: "Invalid token" }, { status: 401 })

  const body: CreateTicketPayload = await request.json()

  if (!body.issue?.trim()) {
    return NextResponse.json({ message: "issue is required" }, { status: 400 })
  }

  const validTypes: TicketType[] = ["general", "billing", "technical", "feature_request", "abuse"]
  const type: TicketType = validTypes.includes(body.type as TicketType)
    ? (body.type as TicketType)
    : "general"

  const row = await queryOne<Record<string, unknown>>(
    `INSERT INTO tickets (user_id, issue, type)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [payload.sub, body.issue.trim(), type]
  )

  if (!row) return NextResponse.json({ message: "Failed to create ticket" }, { status: 500 })
  return NextResponse.json(rowToTicket(row), { status: 201 })
}
