import { NextRequest, NextResponse } from "next/server"

/**
 * YouTube OAuth 2.0 callback handler
 *
 * Flow:
 *  1. Google redirects here with ?code=...&state=...
 *  2. We exchange the code for access + refresh tokens
 *  3. We fetch the user's YouTube channel details
 *  4. We encode the account data and redirect to the accounts dashboard
 *
 * Required env vars:
 *   NEXT_PUBLIC_YOUTUBE_CLIENT_ID   — Google OAuth Client ID
 *   YOUTUBE_CLIENT_SECRET           — Google OAuth Client Secret
 *   NEXT_PUBLIC_APP_URL             — e.g. http://localhost:3000
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get("code")
  const error = searchParams.get("error")
  const errorDescription = searchParams.get("error_description")

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"

  // Handle OAuth errors (user denied access, etc.)
  if (error) {
    console.error("YouTube OAuth error:", error, errorDescription)
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=${encodeURIComponent(error)}&message=${encodeURIComponent(
          errorDescription || "Google authentication failed"
        )}`,
        request.url
      )
    )
  }

  if (!code) {
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=no_code&message=${encodeURIComponent(
          "No authorization code received from Google"
        )}`,
        request.url
      )
    )
  }

  try {
    const clientId = process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID
    const clientSecret = process.env.YOUTUBE_CLIENT_SECRET
    const redirectUri = `${appUrl}/api/auth/callback/youtube`

    if (!clientId || !clientSecret) {
      throw new Error("YouTube OAuth credentials are not configured. Set NEXT_PUBLIC_YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET in your .env.local file.")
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

    const tokenData = await tokenResponse.json()

    if (tokenData.error) {
      throw new Error(
        `Token exchange failed: ${tokenData.error_description || tokenData.error}`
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

    const channelData = await channelResponse.json()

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
    const snippet = channel.snippet
    const statistics = channel.statistics

    // ----------------------------------------------------------------
    // Step 3: Build the account data payload and redirect to dashboard
    // ----------------------------------------------------------------
    const accountData = {
      platform: "youtube",
      channelId: channel.id,
      channelTitle: snippet.title,
      channelHandle: snippet.customUrl || null,
      avatarUrl: snippet.thumbnails?.default?.url || null,
      subscriberCount: parseInt(statistics.subscriberCount || "0", 10),
      accessToken: access_token,
      refreshToken: refresh_token || null,
      // Google access tokens expire in ~1 hour; store the expiry time
      tokenExpiresAt: new Date(Date.now() + (expires_in || 3600) * 1000).toISOString(),
    }

    const encodedData = encodeURIComponent(JSON.stringify(accountData))

    return NextResponse.redirect(
      new URL(`/dashboard/accounts?success=true&data=${encodedData}`, request.url)
    )
  } catch (err: any) {
    console.error("YouTube OAuth callback error:", err)
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=callback_failed&message=${encodeURIComponent(
          err.message || "YouTube authentication failed"
        )}`,
        request.url
      )
    )
  }
}
