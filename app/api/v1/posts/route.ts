import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query, queryOne } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters"
import type { PostData, PostResponse } from "@/types/social"

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const status = searchParams.get("status")
  const limit = Math.min(parseInt(searchParams.get("limit") ?? "50", 10), 300)

  const params: (string | number)[] = [payload.sub]
  let where = "WHERE user_id = $1"
  if (status) {
    params.push(status)
    where += ` AND status = $${params.length}`
  }
  params.push(limit)

  const posts = await query(
    `SELECT id, platform, account_ids AS "accountIds", content, media_urls AS "mediaUrls",
     media_source AS "mediaSource", scheduled_at AS "scheduledAt", status,
     created_at AS "createdAt", updated_at AS "updatedAt"
     FROM posts ${where} ORDER BY scheduled_at ASC NULLS LAST, created_at DESC LIMIT $${params.length}`,
    params
  )

  return NextResponse.json({ posts })
}

export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const body: Omit<PostData, "platform"> & { platform?: string; status?: string } = await request.json()

  if (!body.content) {
    return NextResponse.json({ message: "Post content is required" }, { status: 400 })
  }
  if (!body.accountIds || body.accountIds.length === 0) {
    return NextResponse.json({ message: "At least one account must be selected" }, { status: 400 })
  }

  const firstAccount = await queryOne<{ platform: string }>(
    "SELECT platform FROM social_accounts WHERE account_id = $1 AND user_id = $2",
    [body.accountIds[0], payload.sub]
  )

  if (!firstAccount) {
    return NextResponse.json({ message: "Account not found" }, { status: 404 })
  }

  const derivedPlatform = firstAccount.platform
  const status =
    body.status === "draft" ? "draft" : body.scheduledAt ? "scheduled" : "published"

  const [post] = await query(
    `INSERT INTO posts (user_id, platform, account_ids, content, media_urls, media_source, scheduled_at, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, platform, account_ids AS "accountIds", content, scheduled_at AS "scheduledAt",
     status, created_at AS "createdAt"`,
    [
      payload.sub,
      derivedPlatform,
      body.accountIds,
      body.content,
      body.mediaUrls ?? [],
      body.mediaSource ?? "local",
      body.scheduledAt ?? null,
      status,
    ]
  )

  const results: PostResponse[] = []

  if (status === "published") {
    for (const accountId of body.accountIds) {
      const account = await queryOne<{ access_token: string; platform: string; page_id: string | null }>(
        "SELECT access_token, platform, page_id FROM social_accounts WHERE account_id = $1 AND user_id = $2",
        [accountId, payload.sub]
      )
      if (!account) continue

      try {
        const adapter = AdapterFactory.getAdapter(
          account.platform as any,
          account.access_token,
          accountId,
          account.page_id ?? undefined
        )
        const response = await adapter.schedulePost({
          ...body,
          platform: account.platform as any,
          status: "published",
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        results.push({ ...response, accountId })
      } catch (err) {
        results.push({
          id: `err_${accountId}`,
          platform: account.platform as any,
          accountId,
          status: "failed",
          error: err instanceof Error ? err.message : "Unknown error",
        })
      }
    }
  }

  return NextResponse.json({ post, results }, { status: 201 })
}
