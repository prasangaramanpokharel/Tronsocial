import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"

/**
 * YouTube OAuth 2.0 callback handler
 *
 * Flow:
 *  1. Google redirects here with ?code=...
 *  2. We verify the user's JWT (must be logged in to connect an account)
 *  3. We exchange the code for access + refresh tokens
 *  4. We fetch the user's YouTube channel details via YouTube Data API v3
 *  5. We upsert a row in social_accounts and redirect to the accounts dashboard
 *
 * Required env vars:
 *   NEXT_PUBLIC_YOUTUBE_CLIENT_ID   — Google OAuth Client ID
 *   YOUTUBE_CLIENT_SECRET           — Google OAuth Client Secret
 *   NEXT_PUBLIC_APP_URL             — e.g. http://192.168.1.64:3000
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get("code")
  const error = searchParams.get("error")
  const errorDescription = searchParams.get("error_description")

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "")

  // Handle OAuth errors (user denied access, etc.)
  if (error) {
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=${encodeURIComponent(error)}&message=${encodeURIComponent(
          errorDescription || "Google authentication failed"
        )}`,
        appUrl
      )
    )
  }

  if (!code) {
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=no_code&message=${encodeURIComponent(
          "No authorization code received from Google"
        )}`,
        appUrl
      )
    )
  }

  // Require a logged-in session — YouTube accounts are connected to an existing user
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) {
    return NextResponse.redirect(new URL("/login?error=session_expired", appUrl))
  }

  try {
    const clientId = process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID
    const clientSecret = process.env.YOUTUBE_CLIENT_SECRET
    const redirectUri = `${appUrl}/api/auth/callback/youtube`

    if (!clientId || !clientSecret) {
      throw new Error(
        "YouTube OAuth credentials are not configured. Set NEXT_PUBLIC_YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET in .env"
      )
    }

    // ----------------------------------------------------------------
    // Step 1: Exchange authorization code for tokens
    // ----------------------------------------------------------------
    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    })

    const tokenData = await tokenResponse.json() as {
      access_token?: string
      refresh_token?: string
      expires_in?: number
      error?: string
      error_description?: string
    }

    if (tokenData.error || !tokenData.access_token) {
      throw new Error(
        `Token exchange failed: ${tokenData.error_description || tokenData.error || "Unknown error"}`
      )
    }

    const { access_token, refresh_token, expires_in } = tokenData

    // ----------------------------------------------------------------
    // Step 2: Fetch the user's YouTube channel details
    // ----------------------------------------------------------------
    const channelResponse = await fetch(
      "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
      {
        headers: {
          Authorization: `Bearer ${access_token}`,
        },
      }
    )

    const channelData = await channelResponse.json() as {
      error?: { message?: string }
      items?: Array<{
        id: string
        snippet: {
          title: string
          customUrl?: string
          thumbnails?: { default?: { url?: string } }
        }
        statistics: {
          subscriberCount?: string
        }
      }>
    }

    if (channelData.error) {
      throw new Error(
        `Failed to fetch YouTube channel: ${channelData.error.message || "Unknown error"}`
      )
    }

    if (!channelData.items || channelData.items.length === 0) {
      throw new Error(
        "No YouTube channel found for this Google account. Please make sure you have a YouTube channel."
      )
    }

    const channel = channelData.items[0]
    const channelId: string = channel.id
    const channelTitle: string = channel.snippet.title
    const channelHandle: string | null = channel.snippet.customUrl || null
    const avatarUrl: string | null = channel.snippet.thumbnails?.default?.url || null
    const subscriberCount: number = parseInt(channel.statistics.subscriberCount || "0", 10)
    const tokenExpiresAt: Date = new Date(Date.now() + (expires_in || 3600) * 1000)

    // ----------------------------------------------------------------
    // Step 3: Upsert social_accounts row — never expose tokens in URL
    // ----------------------------------------------------------------
    await query(
      `INSERT INTO social_accounts
         (user_id, account_id, platform, username, display_name, avatar_url, followers_count,
          access_token, refresh_token, token_expires_at, connection_status)
       VALUES ($1, $2, 'youtube', $3, $4, $5, $6, $7, $8, $9, 'connected')
       ON CONFLICT (account_id) DO UPDATE SET
         access_token      = EXCLUDED.access_token,
         refresh_token     = COALESCE(EXCLUDED.refresh_token, social_accounts.refresh_token),
         token_expires_at  = EXCLUDED.token_expires_at,
         display_name      = EXCLUDED.display_name,
         username          = EXCLUDED.username,
         followers_count   = EXCLUDED.followers_count,
         avatar_url        = COALESCE(social_accounts.avatar_url, EXCLUDED.avatar_url),
         connection_status = 'connected',
         last_synced_at    = NOW()`,
      [
        payload.sub,
        `youtube_${channelId}`,
        channelHandle || channelTitle,
        channelTitle,
        avatarUrl,
        subscriberCount,
        access_token,
        refresh_token || null,
        tokenExpiresAt,
      ]
    )

    return NextResponse.redirect(new URL("/dashboard/accounts?success=true", appUrl))
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "YouTube authentication failed"
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=yt_callback_failed&message=${encodeURIComponent(message)}`,
        appUrl
      )
    )
  }
}
