import { NextRequest, NextResponse } from "next/server"
import { PostData, PostResponse, Platform } from "@/types/social"
import { AdapterFactory } from "@/services/api/adapters"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query, queryOne } from "@/lib/db"

async function refreshGoogleToken(
  refreshToken: string
): Promise<{ accessToken: string; expiresAt: string } | null> {
  const clientId = process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET

  if (!clientId || !clientSecret || !refreshToken) return null

  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    })
    const data = await res.json()
    if (data.error || !data.access_token) return null
    return {
      accessToken: data.access_token,
      expiresAt: new Date(Date.now() + (data.expires_in || 3600) * 1000).toISOString(),
    }
  } catch {
    return null
  }
}

export async function POST(request: NextRequest) {
  try {
    const token = getTokenFromRequest(request)
    const payload = token ? await verifyToken(token) : null
    if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

    const postData: PostData = await request.json()

    if (!postData.accountIds || postData.accountIds.length === 0) {
      return NextResponse.json({ message: "At least one account must be selected" }, { status: 400 })
    }
    if (!postData.content) {
      return NextResponse.json({ message: "Post content is required" }, { status: 400 })
    }

    const results: PostResponse[] = []

    for (const accountId of postData.accountIds) {
      try {
        const account = await queryOne<{
          platform: string
          access_token: string
          refresh_token: string | null
          token_expires_at: string | null
          page_id: string | null
        }>(
          "SELECT platform, access_token, refresh_token, token_expires_at, page_id FROM social_accounts WHERE account_id = $1 AND user_id = $2",
          [accountId, payload.sub]
        )

        if (!account) {
          results.push({
            id: `error_${accountId}`,
            platform: postData.platform,
            accountId,
            status: "failed",
            error: "Account not found. Please reconnect it.",
          })
          continue
        }

        const platform = account.platform as Platform
        let accessToken = account.access_token
        let newAccessToken: string | undefined
        let newTokenExpiresAt: string | undefined

        if (!accessToken) {
          results.push({
            id: `error_${accountId}`,
            platform,
            accountId,
            status: "failed",
            error: "No access token found for this account. Please reconnect it.",
          })
          continue
        }

        if (account.token_expires_at && account.refresh_token) {
          const expiresAt = new Date(account.token_expires_at).getTime()
          if (expiresAt - Date.now() < 5 * 60 * 1000) {
            const refreshed = await refreshGoogleToken(account.refresh_token)
            if (refreshed) {
              accessToken = refreshed.accessToken
              newAccessToken = refreshed.accessToken
              newTokenExpiresAt = refreshed.expiresAt
              await query(
                "UPDATE social_accounts SET access_token = $1, token_expires_at = $2 WHERE account_id = $3 AND user_id = $4",
                [refreshed.accessToken, refreshed.expiresAt, accountId, payload.sub]
              )
            } else {
              results.push({
                id: `error_${accountId}`,
                platform,
                accountId,
                status: "failed",
                error: "Access token expired and could not be refreshed. Please reconnect this account.",
              })
              continue
            }
          }
        }

        const adapter = AdapterFactory.getAdapter(
          platform,
          accessToken,
          accountId,
          account.page_id ?? undefined
        )

        const response = await adapter.schedulePost({ ...postData, platform })

        results.push({
          ...response,
          accountId,
          ...(newAccessToken && { newAccessToken, newTokenExpiresAt }),
        })

        try {
          const isScheduled = postData.scheduledAt && new Date(postData.scheduledAt) > new Date()
          await query(
            `INSERT INTO posts
               (user_id, platform, account_ids, content, tags, media_urls, media_source,
                scheduled_at, status, external_id, published_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
            [
              payload.sub,
              platform,
              [accountId],
              postData.content,
              postData.tags && postData.tags.length > 0 ? postData.tags : [],
              postData.mediaUrls && postData.mediaUrls.length > 0 ? postData.mediaUrls : [],
              postData.mediaSource || "local",
              postData.scheduledAt ? new Date(postData.scheduledAt).toISOString() : null,
              isScheduled ? "scheduled" : "published",
              response.externalId || null,
              isScheduled ? null : new Date().toISOString(),
            ]
          )

          if (!isScheduled && process.env.CRON_SECRET) {
            const appUrl = process.env.NEXT_PUBLIC_APP_URL!
            const cronHeaders = { "x-cron-secret": process.env.CRON_SECRET }
            fetch(`${appUrl}/api/v1/cron/sync-stats`, { method: "POST", headers: cronHeaders })
              .then(() => fetch(`${appUrl}/api/v1/cron/sync-analytics`, { method: "POST", headers: cronHeaders }))
              .catch(() => undefined)
          }
        } catch {
        }
      } catch (error) {
        results.push({
          id: `error_${accountId}`,
          platform: postData.platform,
          accountId,
          status: "failed",
          error: error instanceof Error ? error.message : "Unknown error",
        })
      }
    }

    const allFailed = results.every((r) => r.status === "failed")
    if (allFailed) {
      return NextResponse.json({ message: "All posts failed to publish", results }, { status: 500 })
    }

    return NextResponse.json(results)
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Failed to publish post" },
      { status: 500 }
    )
  }
}
