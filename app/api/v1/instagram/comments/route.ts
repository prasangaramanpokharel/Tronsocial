import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { InstagramAdapter } from "@/services/api/adapters/instagramAdapter"

export async function GET(request: NextRequest) {
  try {
    const token = getTokenFromRequest(request)
    if (!token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const payload = await verifyToken(token)
    if (!payload?.sub) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const accountId = searchParams.get("accountId")
    const postId = searchParams.get("postId")

    if (!accountId) {
      return NextResponse.json({ error: "Account ID is required" }, { status: 400 })
    }

    // Get Instagram account details from database
    const accounts = await query(
      `SELECT * FROM social_accounts WHERE user_id = $1 AND account_id = $2 AND platform = 'instagram'`,
      [payload.sub, accountId]
    )

    if (accounts.length === 0) {
      return NextResponse.json({ error: "Instagram account not found" }, { status: 404 })
    }

    const instagramAccount = accounts[0] as unknown as {
      access_token: string
      external_id: string
      account_id: string
    }
    
    if (!instagramAccount.access_token || !instagramAccount.external_id) {
      return NextResponse.json({ error: "Instagram account not properly connected" }, { status: 400 })
    }

    // Create Instagram adapter
    const adapter = new InstagramAdapter(
      instagramAccount.access_token,
      instagramAccount.account_id,
      instagramAccount.external_id
    )

    let comments
    if (postId) {
      // Fetch comments for specific post
      comments = await adapter.fetchComments(postId)
    } else {
      // Fetch all comments across recent posts
      comments = await adapter.fetchAllComments()
    }

    return NextResponse.json({ 
      success: true,
      comments 
    })

  } catch (error) {
    return NextResponse.json(
      { 
        error: error instanceof Error ? error.message : "Failed to fetch Instagram comments",
        details: error instanceof Error ? error.stack : undefined
      }, 
      { status: 500 }
    )
  }
}