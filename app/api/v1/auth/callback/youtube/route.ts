import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { redisCache } from "@/lib/upstash/upstash"
import { checkAccountLimit } from "@/lib/featureGate"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get("code")
  const error = searchParams.get("error")
  const errorDescription = searchParams.get("error_description")
  const appUrl = process.env.NEXT_PUBLIC_APP_URL!

  if (error) {
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=${encodeURIComponent(error)}&message=${encodeURIComponent(errorDescription || "Google authentication failed")}`,
        appUrl
      )
    )
  }

  if (!code) {
    return NextResponse.redirect(new URL("/dashboard/accounts?error=no_code", appUrl))
  }

  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) {
    return NextResponse.redirect(new URL("/login?error=session_expired", appUrl))
  }

  const clientId = process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL("/dashboard/accounts?error=yt_not_configured&message=YouTube+OAuth+credentials+not+set", appUrl)
    )
  }

  try {
    const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/auth/callback/youtube`

    // Check account limit before proceeding
    const accountLimitCheck = await checkAccountLimit(payload.sub)
    if (!accountLimitCheck.allowed) {
      return NextResponse.redirect(
        new URL(
          `/dashboard/accounts?error=account_limit&message=${encodeURIComponent(`Your ${accountLimitCheck.planName} plan allows ${accountLimitCheck.limit} connected account${accountLimitCheck.limit === 1 ? '' : 's'}. You currently have ${accountLimitCheck.used} account${accountLimitCheck.used === 1 ? '' : 's'} connected.`)}&planName=${accountLimitCheck.planName}&limit=${accountLimitCheck.limit}&used=${accountLimitCheck.used}`,
          appUrl
        )
      )
    }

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
      throw new Error(`Token exchange failed: ${tokenData.error_description || tokenData.error}`)
    }

    const { access_token, refresh_token } = tokenData

    const channelResponse = await fetch(
      "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
      { headers: { Authorization: `Bearer ${access_token}` } }
    )
    const channelData = await channelResponse.json()
    if (channelData.error) throw new Error(`Failed to fetch YouTube channel: ${channelData.error.message}`)
    if (!channelData.items?.length) {
      throw new Error("No YouTube channel found for this Google account.")
    }

    const channel = channelData.items[0]
    const snippet = channel.snippet
    const statistics = channel.statistics

    const channelId: string = channel.id
    const displayName: string = snippet.title || channelId
    const username: string = snippet.customUrl ? `@${snippet.customUrl.replace(/^@/, "")}` : `@${channelId}`
    const avatarUrl: string | null = snippet.thumbnails?.default?.url || null
    const subscriberCount: number = parseInt(statistics?.subscriberCount || "0", 10)
    const storedToken: string = refresh_token || access_token

    await query(
      `INSERT INTO social_accounts (user_id, account_id, platform, username, display_name, avatar_url, followers_count, access_token, page_id, connection_status)
       VALUES ($1, $2, 'youtube', $3, $4, $5, $6, $7, $8, 'connected')
       ON CONFLICT (account_id) DO UPDATE SET
         access_token = EXCLUDED.access_token,
         display_name = EXCLUDED.display_name,
         username = EXCLUDED.username,
         followers_count = EXCLUDED.followers_count,
         avatar_url = COALESCE(social_accounts.avatar_url, EXCLUDED.avatar_url),
         connection_status = 'connected',
         last_synced_at = NOW()`,
      [payload.sub, `youtube_${channelId}`, username, displayName, avatarUrl, subscriberCount, storedToken, channelId]
    )

    // Invalidate the accounts cache so the UI updates immediately
    await redisCache.delete(`accounts:${payload.sub}`)

    return NextResponse.redirect(new URL("/dashboard/accounts?success=true", appUrl))
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "YouTube authentication failed"
    return NextResponse.redirect(
      new URL(`/dashboard/accounts?error=yt_callback_failed&message=${encodeURIComponent(message)}`, appUrl)
    )
  }
}
