import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query, queryOne } from "@/lib/db"

interface EvergreenEntry {
  id: string
  user_id: string
  post_id: string
  is_active: boolean
  last_recycled_at: string | null
  recycle_count: number
  created_at: string
  // joined
  content?: string
  platform?: string
  published_at?: string
}

// GET /api/v1/posts/evergreen — list evergreen queue with post details
export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const rows = await query<EvergreenEntry>(
    `SELECT eq.*, p.content, p.platform, p.published_at
     FROM evergreen_queue eq
     JOIN posts p ON p.id = eq.post_id
     WHERE eq.user_id = $1
     ORDER BY eq.created_at DESC`,
    [payload.sub]
  )
  return NextResponse.json({ evergreen: rows })
}

// POST /api/v1/posts/evergreen — add a post to the evergreen queue
export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  const { post_id } = body
  if (!post_id) return NextResponse.json({ message: "post_id is required" }, { status: 400 })

  // Verify the post belongs to this user
  const post = await queryOne<{ id: string }>(
    `SELECT id FROM posts WHERE id = $1 AND user_id = $2`,
    [post_id, payload.sub]
  )
  if (!post) return NextResponse.json({ message: "Post not found" }, { status: 404 })

  const row = await queryOne<EvergreenEntry>(
    `INSERT INTO evergreen_queue (user_id, post_id)
     VALUES ($1, $2)
     ON CONFLICT (user_id, post_id) DO UPDATE SET is_active = TRUE
     RETURNING *`,
    [payload.sub, post_id]
  )
  return NextResponse.json({ evergreen: row }, { status: 201 })
}

// DELETE /api/v1/posts/evergreen?id=xxx — remove from evergreen queue
export async function DELETE(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const id = new URL(request.url).searchParams.get("id")
  if (!id) return NextResponse.json({ message: "id is required" }, { status: 400 })

  await query(
    `DELETE FROM evergreen_queue WHERE id = $1 AND user_id = $2`,
    [id, payload.sub]
  )
  return NextResponse.json({ success: true })
}
