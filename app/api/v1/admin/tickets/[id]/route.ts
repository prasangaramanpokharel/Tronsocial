import { NextRequest, NextResponse } from "next/server"
import { query, queryOne } from "@/lib/db"
import { requireAdmin, isNextResponse } from "@/lib/admin-auth"
import { getTokenFromRequest, verifyToken } from "@/lib/auth"
import { UpdateTicketPayload, Ticket, TicketStatus, TicketType } from "@/types/subscription"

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
    responderName: (r.responder_name as string) ?? undefined,
  }
}

// ── GET /api/v1/admin/tickets/[id] ──────────────────────────────────────────

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const token = getTokenFromRequest(request)
  if (!token) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  const payload = await verifyToken(token)
  if (!payload) return NextResponse.json({ message: "Invalid token" }, { status: 401 })

  const { id } = await params

  const row = await queryOne<Record<string, unknown>>(
    `SELECT t.*,
       u.name  AS user_name,
       u.email AS user_email,
       r.name  AS responder_name
     FROM tickets t
     LEFT JOIN users u ON u.id = t.user_id
     LEFT JOIN users r ON r.id = t.responded_by
     WHERE t.id = $1`,
    [id]
  )

  if (!row) return NextResponse.json({ message: "Not found" }, { status: 404 })

  // Users can only see their own tickets
  const isAdmin = payload.role === "admin" || payload.role === "owner"
  if (!isAdmin && row.user_id !== payload.sub) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 })
  }

  return NextResponse.json(rowToTicket(row))
}

// ── PATCH /api/v1/admin/tickets/[id] ────────────────────────────────────────
// Admin: update status, response, type.
// Users: can only close their own open tickets.

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const token = getTokenFromRequest(request)
  if (!token) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  const payload = await verifyToken(token)
  if (!payload) return NextResponse.json({ message: "Invalid token" }, { status: 401 })

  const { id } = await params
  const body: UpdateTicketPayload = await request.json()

  const existing = await queryOne<Record<string, unknown>>(
    "SELECT * FROM tickets WHERE id = $1",
    [id]
  )
  if (!existing) return NextResponse.json({ message: "Not found" }, { status: 404 })

  const isAdmin = payload.role === "admin" || payload.role === "owner"

  // Non-admin users can only close their own tickets
  if (!isAdmin) {
    if (existing.user_id !== payload.sub) {
      return NextResponse.json({ message: "Forbidden" }, { status: 403 })
    }
    if (body.status && body.status !== "closed") {
      return NextResponse.json({ message: "Users can only set status to 'closed'" }, { status: 403 })
    }
    const updated = await queryOne<Record<string, unknown>>(
      `UPDATE tickets
       SET status = COALESCE($1, status), updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [body.status ?? null, id]
    )
    if (!updated) return NextResponse.json({ message: "Update failed" }, { status: 500 })
    return NextResponse.json(rowToTicket(updated))
  }

  // Admin path — full update
  const validStatuses: TicketStatus[] = ["open", "in_progress", "resolved", "closed"]
  const status = body.status && validStatuses.includes(body.status)
    ? body.status
    : (existing.status as TicketStatus)

  const response =
    body.response !== undefined ? (body.response?.trim() ?? null) : (existing.response as string | null)

  const hasResponse = response !== null && response !== (existing.response as string | null)
  const respondedBy = hasResponse ? payload.sub : (existing.responded_by as string | null)
  const respondedAt = hasResponse ? "NOW()" : null

  let updatedRow: Record<string, unknown> | null

  if (hasResponse) {
    updatedRow = await queryOne<Record<string, unknown>>(
      `UPDATE tickets
       SET status = $1, response = $2, responded_by = $3, responded_at = NOW(), updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [status, response, respondedBy, id]
    )
  } else {
    updatedRow = await queryOne<Record<string, unknown>>(
      `UPDATE tickets
       SET status = $1, response = $2, updated_at = NOW()
       WHERE id = $3
       RETURNING *`,
      [status, response, id]
    )
  }

  if (!updatedRow) return NextResponse.json({ message: "Update failed" }, { status: 500 })
  return NextResponse.json(rowToTicket(updatedRow))
}

// ── DELETE /api/v1/admin/tickets/[id] ───────────────────────────────────────

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const { id } = await params
  await query("DELETE FROM tickets WHERE id = $1", [id])
  return new NextResponse(null, { status: 204 })
}
