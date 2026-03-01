import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { Platform, PostStatus } from "@/types/social"

interface PostRow {
  id: string
  platform: string
  account_ids: string[]
  content: string
  tags: string[] | null
  media_urls: string[] | null
  media_source: string | null
  scheduled_at: string | null
  status: string
  external_id: string | null
  published_at: string | null
  created_at: string
  updated_at: string
}

export interface PostRecord {
  id: string
  platform: Platform
  accountIds: string[]
  content: string
  tags: string[]
  mediaUrls: string[]
  mediaSource: string
  scheduledAt: string | null
  status: PostStatus
  externalId: string | null
  publishedAt: string | null
  createdAt: string
  updatedAt: string
}

/**
 * GET /api/posts
 * Returns all posts (scheduled + published) for the authenticated user.
 * Optional query params:
 *   status=scheduled|published|all  (default: all)
 */
export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const statusFilter = searchParams.get("status") || "all"

  let statusClause = ""
  const params: unknown[] = [payload.sub]

  if (statusFilter === "scheduled") {
    statusClause = "AND status = 'scheduled'"
  } else if (statusFilter === "published") {
    statusClause = "AND status = 'published'"
  }

  const rows = await query<PostRow>(
    `SELECT id, platform, account_ids, content, tags, media_urls, media_source,
            scheduled_at, status, external_id, published_at, created_at, updated_at
     FROM posts
     WHERE user_id = $1 ${statusClause}
     ORDER BY COALESCE(scheduled_at, published_at, created_at) DESC
     LIMIT 200`,
    params
  )

  const posts: PostRecord[] = rows.map(row => ({
    id: row.id,
    platform: row.platform as Platform,
    accountIds: row.account_ids ?? [],
    content: row.content,
    tags: row.tags ?? [],
    mediaUrls: row.media_urls ?? [],
    mediaSource: row.media_source ?? "local",
    scheduledAt: row.scheduled_at,
    status: row.status as PostStatus,
    externalId: row.external_id,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }))

  return NextResponse.json({ posts })
}
