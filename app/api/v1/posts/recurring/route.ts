import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query, queryOne } from "@/lib/db"

interface RecurringPost {
  id: string
  user_id: string
  platform: string
  account_ids: string[]
  content: string
  tags: string[]
  media_urls: string[]
  media_source: string
  frequency: string
  interval_value: number
  next_run_at: string | null
  end_at: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

// GET /api/v1/posts/recurring — list all recurring post templates
export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const rows = await query<RecurringPost>(
    `SELECT * FROM recurring_posts WHERE user_id = $1 ORDER BY created_at DESC`,
    [payload.sub]
  )
  return NextResponse.json({ recurring: rows })
}

// POST /api/v1/posts/recurring — create a new recurring template
export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  const { platform, account_ids, content, tags, media_urls, media_source, frequency, interval_value, next_run_at, end_at } = body

  if (!platform || !content) {
    return NextResponse.json({ message: "platform and content are required" }, { status: 400 })
  }

  const VALID = ["daily", "weekly", "monthly"]
  if (frequency && !VALID.includes(frequency)) {
    return NextResponse.json({ message: "frequency must be daily, weekly, or monthly" }, { status: 400 })
  }

  const row = await queryOne<RecurringPost>(
    `INSERT INTO recurring_posts
      (user_id, platform, account_ids, content, tags, media_urls, media_source, frequency, interval_value, next_run_at, end_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING *`,
    [
      payload.sub,
      platform,
      account_ids ?? [],
      content,
      tags ?? [],
      media_urls ?? [],
      media_source ?? "local",
      frequency ?? "weekly",
      interval_value ?? 1,
      next_run_at ?? null,
      end_at ?? null,
    ]
  )
  return NextResponse.json({ recurring: row }, { status: 201 })
}

// PATCH /api/v1/posts/recurring?id=xxx — update a recurring template
export async function PATCH(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const id = new URL(request.url).searchParams.get("id")
  if (!id) return NextResponse.json({ message: "id is required" }, { status: 400 })

  const body = await request.json().catch(() => ({}))

  // Build dynamic update
  const fields: string[] = []
  const values: unknown[] = []
  let idx = 1

  const allowed = ["content", "frequency", "interval_value", "next_run_at", "end_at", "is_active", "tags", "media_urls"]
  for (const key of allowed) {
    if (key in body) {
      fields.push(`${key} = $${idx++}`)
      values.push(body[key])
    }
  }
  if (fields.length === 0) return NextResponse.json({ message: "No fields to update" }, { status: 400 })

  fields.push(`updated_at = NOW()`)
  values.push(id, payload.sub)

  const row = await queryOne<RecurringPost>(
    `UPDATE recurring_posts SET ${fields.join(", ")} WHERE id = $${idx} AND user_id = $${idx + 1} RETURNING *`,
    values as string[]
  )
  if (!row) return NextResponse.json({ message: "Not found" }, { status: 404 })
  return NextResponse.json({ recurring: row })
}

// DELETE /api/v1/posts/recurring?id=xxx — delete a recurring template
export async function DELETE(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const id = new URL(request.url).searchParams.get("id")
  if (!id) return NextResponse.json({ message: "id is required" }, { status: 400 })

  await query(
    `DELETE FROM recurring_posts WHERE id = $1 AND user_id = $2`,
    [id, payload.sub]
  )
  return NextResponse.json({ success: true })
}
