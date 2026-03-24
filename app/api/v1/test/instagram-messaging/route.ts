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

    // Get all Instagram accounts for the user
    const accounts = await query(
      `SELECT * FROM social_accounts WHERE user_id = $1 AND platform = 'instagram'`,
      [payload.sub]
    )

    if (accounts.length === 0) {
      return NextResponse.json({ error: "No Instagram accounts found" }, { status: 404 })
    }

    const results = []

    for (const account of accounts) {
      const typedAccount = account as any
      
      if (!typedAccount.access_token || !typedAccount.external_id) {
        results.push({
          accountId: typedAccount.account_id,
          status: "error",
          error: "Account not properly connected"
        })
        continue
      }

      try {
        const adapter = new InstagramAdapter(
          typedAccount.access_token,
          typedAccount.account_id,
          typedAccount.external_id
        )

        // Test Instagram messaging permission
        const messages = await adapter.fetchMessages()
        
        results.push({
          accountId: typedAccount.account_id,
          status: "success",
          messagesCount: messages.length,
          messages: messages.slice(0, 3), // Return first 3 for review
          permissions: {
            instagram_manage_messages: "✅ WORKING",
            status: "This permission allows reading Instagram direct messages"
          }
        })

      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error"
        
        if (errorMessage.includes("INSTAGRAM_MESSAGING_NOT_CONFIGURED")) {
          results.push({
            accountId: typedAccount.account_id,
            status: "permission_required",
            error: "instagram_business_manage_messages permission required",
            solution: {
              step1: "Go to developers.facebook.com → your app",
              step2: "Open App Review → Permissions and Features", 
              step3: "Find instagram_business_manage_messages → click 'Get advanced access'",
              step4: "Submit for review with use case: 'Reading Instagram direct messages for customer support'",
              step5: "Reconnect Instagram account after approval"
            },
            permissions: {
              instagram_manage_messages: "❌ REQUIRES APP REVIEW",
              status: "Permission exists in OAuth scopes but needs Facebook approval"
            }
          })
        } else {
          results.push({
            accountId: typedAccount.account_id,
            status: "error",
            error: errorMessage,
            permissions: {
              instagram_manage_messages: "❓ UNKNOWN",
              status: "API call failed - check connection"
            }
          })
        }
      }
    }

    return NextResponse.json({ 
      success: true,
      message: "Instagram messaging permission test completed",
      results,
      appReviewNote: "This endpoint demonstrates the instagram_business_manage_messages permission usage for Facebook App Review",
      timestamp: new Date().toISOString()
    })

  } catch (error) {
    console.error("Instagram messaging test error:", error)
    return NextResponse.json(
      { 
        error: error instanceof Error ? error.message : "Failed to test Instagram messaging",
        details: error instanceof Error ? error.stack : undefined
      }, 
      { status: 500 }
    )
  }
}