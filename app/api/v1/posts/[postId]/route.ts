import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query, queryOne } from "@/lib/db"

export async function GET(request: NextRequest, { params }: { params: Promise<{ postId: string }> }) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { postId } = await params

  const post = await queryOne(
    `SELECT id, platform, account_ids AS "accountIds", content, media_urls AS "mediaUrls",
     media_source AS "mediaSource", scheduled_at AS "scheduledAt", status,
     external_id AS "externalId", error_message AS "errorMessage",
     published_at AS "publishedAt", created_at AS "createdAt", updated_at AS "updatedAt"
     FROM posts WHERE id = $1 AND user_id = $2`,
    [postId, payload.sub]
  )

  if (!post) return NextResponse.json({ message: "Post not found" }, { status: 404 })

  const stats = await query(
    `SELECT id, account_id AS "accountId", platform, likes, comments, shares, reach, impressions, fetched_at AS "fetchedAt"
     FROM post_stats WHERE post_id = $1`,
    [postId]
  )

  return NextResponse.json({ post, stats })
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ postId: string }> }) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { postId } = await params

  const existing = await queryOne<{ id: string; status: string }>(
    "SELECT id, status FROM posts WHERE id = $1 AND user_id = $2",
    [postId, payload.sub]
  )
  if (!existing) return NextResponse.json({ message: "Post not found" }, { status: 404 })
  if (existing.status === "published") {
    return NextResponse.json({ message: "Published posts cannot be edited" }, { status: 400 })
  }

  const body: { content?: string; scheduledAt?: string | null; mediaUrls?: string[]; status?: string } = await request.json()

  const fields: string[] = []
  const values: unknown[] = []

  if (body.content !== undefined) {
    fields.push(`content = $${values.length + 1}`)
    values.push(body.content)
  }
  if (body.scheduledAt !== undefined) {
    fields.push(`scheduled_at = $${values.length + 1}`)
    values.push(body.scheduledAt ?? null)
  }
  if (body.mediaUrls !== undefined) {
    fields.push(`media_urls = $${values.length + 1}`)
    values.push(body.mediaUrls)
  }
  if (body.status === "scheduled" && existing.status === "failed") {
    fields.push(`status = $${values.length + 1}`)
    values.push("scheduled")
    fields.push(`error_message = NULL`)
  }

  if (fields.length === 0) {
    return NextResponse.json({ message: "No fields to update" }, { status: 400 })
  }

  fields.push(`updated_at = NOW()`)
  values.push(postId, payload.sub)

  const [post] = await query(
    `UPDATE posts SET ${fields.join(", ")} WHERE id = $${values.length - 1} AND user_id = $${values.length}
     RETURNING id, platform, account_ids AS "accountIds", content, scheduled_at AS "scheduledAt",
     status, updated_at AS "updatedAt"`,
    values
  )

  return NextResponse.json({ post })
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ postId: string }> }) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { postId } = await params

  const existing = await queryOne(
    "SELECT id FROM posts WHERE id = $1 AND user_id = $2",
    [postId, payload.sub]
  )

  if (!existing) return NextResponse.json({ message: "Post not found" }, { status: 404 })

  await query("DELETE FROM posts WHERE id = $1 AND user_id = $2", [postId, payload.sub])

  return NextResponse.json({ message: "Post deleted" })
}
