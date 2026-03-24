import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { InstagramAdapter } from "@/services/api/adapters/instagramAdapter"

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  try {
    // Get all connected Instagram accounts
    const accounts = await query<{
      account_id: string
      platform: string
      access_token: string
      page_id: string | null
      username: string
      display_name: string
    }>(
      "SELECT account_id, platform, access_token, page_id, username, display_name FROM social_accounts WHERE user_id = $1 AND platform = 'instagram' AND connection_status = 'connected'",
      [payload.sub]
    )

    if (accounts.length === 0) {
      return NextResponse.json({ message: "No Instagram accounts connected" })
    }

    const debugResults = []

    for (const account of accounts) {
      try {
        const adapter = new InstagramAdapter(
          account.access_token,
          account.account_id,
          account.page_id || undefined
        )

        // Test 1: Fetch profile
        let profile = null
        let profileError = null
        try {
          profile = await adapter.fetchProfile()
        } catch (err) {
          profileError = err instanceof Error ? err.message : 'Unknown error'
        }

        // Test 2: Fetch recent media IDs
        let recentMediaIds: string[] = []
        let mediaError = null
        try {
          const res = await fetch(
            `https://graph.facebook.com/v18.0/${account.page_id}/media?fields=id,caption,comments_count&limit=10&access_token=${account.access_token}`
          )
          const data = await res.json()
          if (data.error) {
            mediaError = data.error.message
          } else {
            recentMediaIds = (data.data || []).map((item: any) => item.id)
          }
        } catch (err) {
          mediaError = err instanceof Error ? err.message : 'Unknown error'
        }

        // Test 3: Try to fetch comments from recent posts
        let commentsResults = []
        for (const mediaId of recentMediaIds.slice(0, 3)) { // Test only first 3 posts
          try {
            const comments = await adapter.fetchComments(mediaId)
            commentsResults.push({
              mediaId,
              commentsCount: comments.length,
              comments: comments.slice(0, 2) // Show only first 2 comments
            })
          } catch (err) {
            commentsResults.push({
              mediaId,
              error: err instanceof Error ? err.message : 'Unknown error'
            })
          }
        }

        debugResults.push({
          account: {
            id: account.account_id,
            username: account.username,
            displayName: account.display_name,
            pageId: account.page_id
          },
          profile: {
            success: !!profile,
            data: profile,
            error: profileError
          },
          media: {
            success: !mediaError,
            mediaIds: recentMediaIds,
            count: recentMediaIds.length,
            error: mediaError
          },
          comments: {
            tested: commentsResults.length,
            results: commentsResults
          }
        })

      } catch (err) {
        debugResults.push({
          account: {
            id: account.account_id,
            username: account.username
          },
          error: err instanceof Error ? err.message : 'Unknown error'
        })
      }
    }

    return NextResponse.json({
      message: "Instagram debug results",
      timestamp: new Date().toISOString(),
      accounts: debugResults
    })

  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 })
  }
}