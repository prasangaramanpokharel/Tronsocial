import { NextRequest, NextResponse } from "next/server"
import { ConnectionCredentials, SocialAccount } from "@/types/social"
import { AdapterFactory } from "@/services/api/adapters"

/**
 * Connect a new social media account
 * POST /api/social/connect
 */
export async function POST(request: NextRequest) {
  try {
    const credentials: ConnectionCredentials = await request.json()

    // Validate required fields
    if (!credentials.platform || !credentials.accessToken) {
      return NextResponse.json(
        { message: "Platform and access token are required" },
        { status: 400 }
      )
    }

    // Get adapter and fetch profile
    const tempAccountId = `${credentials.platform}_${Date.now()}`
    const adapter = AdapterFactory.getAdapter(
      credentials.platform,
      credentials.accessToken || "",
      tempAccountId
    )
    
    const profile = await adapter.fetchProfile()

    // Create account record
    const account: SocialAccount = {
      id: `acc_${Date.now()}`,
      accountId: `${credentials.platform}_${profile.id}`,
      platform: credentials.platform,
      username: profile.username,
      displayName: profile.displayName,
      email: undefined,
      avatarUrl: profile.avatarUrl,
      followersCount: profile.followersCount,
      connectionStatus: "connected",
      accessToken: credentials.accessToken,
      refreshToken: undefined,
      tokenExpiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000), // 60 days
      connectedAt: new Date(),
      lastSyncedAt: new Date(),
    }

    // In production, save to database
    // await db.socialAccounts.create(account)

    return NextResponse.json(account)
  } catch (error) {
    console.error("Failed to connect account:", error)
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Failed to connect account",
      },
      { status: 500 }
    )
  }
}
