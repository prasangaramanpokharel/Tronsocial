import { NextRequest, NextResponse } from "next/server"
import { PostData, PostResponse } from "@/types/social"
import { AdapterFactory } from "@/services/api/adapters"

/**
 * Refreshes a Google/YouTube OAuth access token using the stored refresh token.
 * Returns the new access token and its expiry ISO string, or null if refresh fails.
 */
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
    if (data.error || !data.access_token) {
      console.error("Token refresh failed:", data.error_description || data.error)
      return null
    }
    return {
      accessToken: data.access_token,
      expiresAt: new Date(Date.now() + (data.expires_in || 3600) * 1000).toISOString(),
    }
  } catch (err) {
    console.error("Token refresh request failed:", err)
    return null
  }
}

/**
 * Publish or schedule a post to multiple accounts
 * POST /api/posts/publish
 */
export async function POST(request: NextRequest) {
  try {
    const postData: PostData = await request.json()

    // Validate required fields
    if (!postData.accountIds || postData.accountIds.length === 0) {
      return NextResponse.json(
        { message: "At least one account must be selected" },
        { status: 400 }
      )
    }

    if (!postData.content) {
      return NextResponse.json(
        { message: "Post content is required" },
        { status: 400 }
      )
    }

    const results: PostResponse[] = []

    // In production, fetch accounts from database
    // const accounts = await db.socialAccounts.findMany({
    //   where: { accountId: { in: postData.accountIds } }
    // })

    for (const accountId of postData.accountIds) {
      try {
        // Extract platform from accountId (format: platform_id)
        const platform = accountId.split("_")[0] as any

        // Use the real OAuth access token passed from the client (stored in localStorage)
        let accessToken = postData.accountTokens?.[accountId]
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

        // Check if the token is expired or expires within 5 minutes; if so, refresh it
        const expiryStr = postData.accountTokenExpiries?.[accountId]
        const refreshToken = postData.accountRefreshTokens?.[accountId]
        if (expiryStr && refreshToken) {
          const expiresAt = new Date(expiryStr).getTime()
          const isExpiredOrExpiringSoon = expiresAt - Date.now() < 5 * 60 * 1000
          if (isExpiredOrExpiringSoon) {
            const refreshed = await refreshGoogleToken(refreshToken)
            if (refreshed) {
              accessToken = refreshed.accessToken
              newAccessToken = refreshed.accessToken
              newTokenExpiresAt = refreshed.expiresAt
              console.log(`[publish] Refreshed token for ${accountId}, expires ${refreshed.expiresAt}`)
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

        const adapter = AdapterFactory.getAdapter(platform, accessToken, accountId,
          // For Facebook, the accountId format is "facebook_{pageId}" — extract and pass the pageId
          // so the adapter posts to the correct Page endpoint instead of /me/feed.
          platform === "facebook" ? accountId.split("_").slice(1).join("_") : undefined
        )

        // Publish post
        const response = await adapter.schedulePost({
          ...postData,
          platform,
        })

        results.push({
          ...response,
          accountId,
          ...(newAccessToken && { newAccessToken, newTokenExpiresAt }),
        })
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

    // Check if all failed
    const allFailed = results.every(r => r.status === "failed")
    if (allFailed) {
      return NextResponse.json(
        { message: "All posts failed to publish", results },
        { status: 500 }
      )
    }

    return NextResponse.json(results)
  } catch (error) {
    console.error("Failed to publish post:", error)
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Failed to publish post",
      },
      { status: 500 }
    )
  }
}
