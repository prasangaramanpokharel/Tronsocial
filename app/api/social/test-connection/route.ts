import { NextRequest, NextResponse } from "next/server"
import { ConnectionCredentials, SocialAccount } from "@/types/social"
import { AdapterFactory } from "@/services/api/adapters"

/**
 * Test connection to social media platform
 * POST /api/social/test-connection
 */
export async function POST(request: NextRequest) {
  try {
    const credentials: ConnectionCredentials = await request.json()

    // Validate required fields
    if (!credentials.platform) {
      return NextResponse.json(
        { message: "Platform is required" },
        { status: 400 }
      )
    }

    // Get appropriate adapter
    const accessToken = credentials.accessToken || "test_token"
    const testAccountId = `${credentials.platform}_test_${Date.now()}`
    const adapter = AdapterFactory.getAdapter(credentials.platform, accessToken, testAccountId)

    // Test by fetching profile
    const profile = await adapter.fetchProfile()

    // Return account info
    const accountInfo: Partial<SocialAccount> = {
      platform: credentials.platform,
      username: profile.username,
      displayName: profile.displayName,
      followersCount: profile.followersCount,
      avatarUrl: profile.avatarUrl,
    }

    return NextResponse.json({
      success: true,
      message: "Connection successful",
      account: accountInfo,
    })
  } catch (error) {
    console.error("Connection test failed:", error)
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Connection test failed",
      },
      { status: 500 }
    )
  }
}
