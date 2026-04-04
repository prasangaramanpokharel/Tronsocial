import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters"

export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  try {
    const body = await request.json()
    const { accountId, commentId, hide } = body

    if (!accountId || !commentId || typeof hide !== 'boolean') {
      return NextResponse.json({ 
        error: "accountId, commentId, and hide (boolean) are required" 
      }, { status: 400 })
    }

    // Get account details
    const accounts = await query<{
      account_id: string
      platform: string
      access_token: string
      page_id: string | null
    }>(
      `SELECT account_id, platform, access_token, page_id 
       FROM social_accounts 
       WHERE user_id = $1 AND account_id = $2 AND platform = 'facebook' AND connection_status = 'connected'`,
      [payload.sub, accountId]
    )

    if (accounts.length === 0) {
      return NextResponse.json({ error: "Facebook account not found" }, { status: 404 })
    }

    const account = accounts[0]
    
    const adapter = AdapterFactory.getAdapter(
      'facebook',
      account.access_token,
      account.account_id,
      account.page_id ?? undefined
    )

    // Facebook adapter method for hiding/showing comments
    if ("hideComment" in adapter && typeof adapter.hideComment === "function") {
      await adapter.hideComment(commentId, hide)
    } else {
      throw new Error("hideComment method not available on this adapter")
    }

    return NextResponse.json({ 
      success: true,
      message: `Comment ${hide ? 'hidden' : 'shown'} successfully`
    })

  } catch (error) {
    return NextResponse.json({
      error: error instanceof Error ? error.message : 'Failed to toggle comment visibility'
    }, { status: 500 })
  }
}