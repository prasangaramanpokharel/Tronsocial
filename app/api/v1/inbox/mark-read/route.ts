import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  await query(
    `CREATE TABLE IF NOT EXISTS inbox_read_items (
      user_id TEXT NOT NULL,
      item_id TEXT NOT NULL,
      item_type TEXT NOT NULL,
      read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, item_id)
    )`,
    []
  )

  const rows = await query<{ item_id: string }>(
    "SELECT item_id FROM inbox_read_items WHERE user_id = $1",
    [payload.sub]
  )
  return NextResponse.json(rows.map((r) => r.item_id))
}

export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  const { id, type } = body

  if (!id || !type || (type !== "comment" && type !== "message")) {
    return NextResponse.json({ message: "Invalid request" }, { status: 400 })
  }

  await query(
    `INSERT INTO inbox_read_items (user_id, item_id, item_type)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, item_id) DO NOTHING`,
    [payload.sub, id, type]
  )

  return NextResponse.json({ ok: true })
}
