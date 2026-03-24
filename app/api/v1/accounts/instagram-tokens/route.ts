import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  
  if (!payload) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 })
  }

  try {
    // Get all connected Instagram accounts for this user
    const accounts = await query<{
      id: string
      account_id: string
      platform: string
      username: string
      display_name: string
      access_token: string
      page_id: string
      followers_count: number
      connection_status: string
      connected_at: string
    }>(
      `SELECT id, account_id, platform, username, display_name, access_token, 
              page_id, followers_count, connection_status, connected_at
       FROM social_accounts 
       WHERE user_id = $1 AND platform = 'instagram' AND connection_status = 'connected'
       ORDER BY connected_at DESC`,
      [payload.sub]
    )

    // Format the data for testing
    const formattedAccounts = accounts.map(account => ({
      id: account.id,
      accountId: account.account_id,
      username: account.username,
      displayName: account.display_name,
      followersCount: account.followers_count,
      connectionStatus: account.connection_status,
      connectedAt: account.connected_at,
      // For testing purposes - show partial tokens for security
      accessTokenPreview: account.access_token ? 
        `${account.access_token.substring(0, 20)}...${account.access_token.slice(-10)}` : 
        'No token',
      // Full token for testing (remove in production)
      fullAccessToken: account.access_token,
      instagramUserId: account.page_id, // This is the Instagram Business Account ID
      testInstructions: {
        accessToken: account.access_token,
        igUserId: account.page_id,
        howToUse: "Copy these values to the Instagram Business API Review Tests page"
      }
    }))

    return NextResponse.json({
      message: "Connected Instagram accounts for API testing",
      accounts: formattedAccounts,
      totalAccounts: accounts.length,
      instructions: {
        step1: "Copy the 'accessToken' and 'igUserId' values from any account below",
        step2: "Go to /test/instagram-review",
        step3: "Paste these values into the test form",
        step4: "Run the tests to satisfy Facebook App Review requirements",
        warning: "Keep access tokens secure - only use for Facebook App Review testing"
      }
    })

  } catch (error) {
    console.error("Error fetching Instagram accounts:", error)
    return NextResponse.json({
      error: "Failed to fetch Instagram account details"
    }, { status: 500 })
  }
}