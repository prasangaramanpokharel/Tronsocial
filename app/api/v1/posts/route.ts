import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query, queryOne } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters"
import type { PostData, PostResponse, Platform } from "@/types/social"
import { checkPostLimit, hasFeature } from "@/lib/featureGate"

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const status = searchParams.get("status")
  const rawLimit = parseInt(searchParams.get("limit") ?? "50", 10)
  const limit = Math.min(Number.isNaN(rawLimit) ? 50 : rawLimit, 300)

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
     external_id AS "externalId", error_message AS "errorMessage",
     published_at AS "publishedAt", created_at AS "createdAt", updated_at AS "updatedAt"
     FROM posts ${where}
     ORDER BY COALESCE(published_at, scheduled_at) DESC NULLS LAST, created_at DESC
     LIMIT $${params.length}`,
    params
  )

  return NextResponse.json({ posts })
}

export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const body: Omit<PostData, "platform"> & { platform?: string; status?: string } = await request.json()

  if (!body.content) return NextResponse.json({ message: "Post content is required" }, { status: 400 })
  if (!body.accountIds || body.accountIds.length === 0) {
    return NextResponse.json({ message: "At least one account must be selected" }, { status: 400 })
  }

  const userId = payload.sub

  if (body.scheduledAt && body.status !== "draft") {
    const canSchedule = await hasFeature(userId, "post:schedule")
    if (!canSchedule) {
      return NextResponse.json(
        { message: "Scheduling posts requires a Pro plan or higher.", upgradeRequired: true, feature: "post:schedule" },
        { status: 403 }
      )
    }
  }

  if (body.accountIds.length > 1) {
    const canMultiple = await hasFeature(userId, "accounts:multiple")
    if (!canMultiple) {
      return NextResponse.json(
        { message: "Posting to multiple accounts at once requires a Pro plan or higher.", upgradeRequired: true, feature: "accounts:multiple" },
        { status: 403 }
      )
    }
  }

  if (body.mediaUrls && body.mediaUrls.length > 0 && body.mediaSource === "local") {
    const canUpload = await hasFeature(userId, "storage:upload")
    if (!canUpload) {
      return NextResponse.json(
        { message: "Uploading media files requires a Pro plan or higher.", upgradeRequired: true, feature: "storage:upload" },
        { status: 403 }
      )
    }
  }

  if (body.status !== "draft") {
    const limitCheck = await checkPostLimit(userId)
    if (!limitCheck.allowed) {
      return NextResponse.json(
        {
          message: `You've used ${limitCheck.used}/${limitCheck.limit} posts this month on the ${limitCheck.planName} plan. Upgrade to Pro for up to 500 posts per month.`,
          upgradeRequired: true,
          used: limitCheck.used,
          limit: limitCheck.limit,
          planName: limitCheck.planName,
        },
        { status: 429 }
      )
    }
  }

  const ownedAccounts = await query<{ account_id: string; platform: string }>(
    `SELECT account_id, platform FROM social_accounts WHERE account_id = ANY($1) AND user_id = $2`,
    [body.accountIds, payload.sub]
  )

  if (ownedAccounts.length !== body.accountIds.length) {
    return NextResponse.json({ message: "One or more accounts not found" }, { status: 404 })
  }

  const derivedPlatform = ownedAccounts[0].platform
  const status =
    body.status === "draft" ? "draft" : body.scheduledAt ? "scheduled" : "published"

  const [post] = await query<{ id: string; platform: string; accountIds: string[]; content: string; scheduledAt: string | null; status: string; createdAt: string }>(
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
          account.platform as Platform,
          account.access_token,
          accountId,
          account.page_id ?? undefined
        )
        const response = await adapter.schedulePost({
          ...body,
          platform: account.platform as Platform,
          status: "published",
          createdAt: new Date(),
          updatedAt: new Date(),
        })
        results.push({ ...response, accountId })

        if (response.externalId) {
          await query(
            `UPDATE posts SET external_id = $1, published_at = NOW(), updated_at = NOW() WHERE id = $2`,
            [response.externalId, post.id]
          )
        }
      } catch (err) {
        results.push({
          id: `err_${accountId}`,
          platform: account.platform as Platform,
          accountId,
          status: "failed",
          error: err instanceof Error ? err.message : "Unknown error",
        })
      }
    }

    // If every publish attempt failed, mark the post as failed in the DB
    const allFailed = results.length > 0 && results.every((r) => r.status === "failed")
    if (allFailed) {
      const firstError = results[0]?.error ?? "All publish attempts failed"
      await query(
        `UPDATE posts SET status = 'failed', error_message = $1, updated_at = NOW() WHERE id = $2`,
        [firstError, post.id]
      )
      post.status = "failed"
    }
  }

  return NextResponse.json({ post, results }, { status: 201 })
}
