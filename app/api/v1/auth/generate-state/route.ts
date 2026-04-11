import { NextRequest, NextResponse } from "next/server"
import { redisCache } from "@/lib/upstash/upstash"

/**
 * Generate and store CSRF state for OAuth
 * Called before redirecting to OAuth provider
 */
export async function POST(request: NextRequest) {
  try {
    const { platform } = await request.json()

    if (!platform || !['facebook', 'instagram', 'tiktok', 'youtube'].includes(platform)) {
      return NextResponse.json(
        { error: "Invalid platform" },
        { status: 400 }
      )
    }

    // Generate random state (CSRF token)
    const state = crypto.randomUUID()

    // Store in Redis with 10-minute expiration
    // TTL: 600 seconds = 10 minutes (standard OAuth state TTL)
    await redisCache.set(
      `oauth_state_${platform}:${state}`,
      JSON.stringify({ platform, createdAt: new Date().toISOString() }),
      600
    )

    return NextResponse.json({ state }, { status: 200 })
  } catch (error) {
    console.error("OAuth state generation error:", error)
    return NextResponse.json(
      { error: "Failed to generate state" },
      { status: 500 }
    )
  }
}
