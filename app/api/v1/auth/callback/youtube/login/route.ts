import { NextRequest, NextResponse } from "next/server"
import { query, queryOne } from "@/lib/db"
import { hashPassword, signToken } from "@/lib/auth"
import { persistUserToken, ensureStorageKey } from "@/lib/storage-auth"

/**
 * YouTube Social Login / Register callback
 *
 * Flow:
 *  1. Google redirects here with ?code=...
 *  2. Exchange code for access + refresh tokens + id_token (OpenID)
 *  3. Fetch Google user profile (name, email, picture) from userinfo endpoint
 *  4. Fetch YouTube channel details
 *  5. Find-or-create user by Google email
 *  6. Upsert YouTube channel into social_accounts
 *  7. Issue JWT → redirect to /dashboard
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get("code")
  const error = searchParams.get("error")
  const errorDescription = searchParams.get("error_description")
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "")

  if (error) {
    return NextResponse.redirect(
      new URL(
        `/login?error=${encodeURIComponent(error)}&message=${encodeURIComponent(errorDescription || "Google authentication failed")}`,
        appUrl
      )
    )
  }

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=no_code", appUrl))
  }

  const clientId = process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL("/login?error=yt_not_configured&message=YouTube+OAuth+credentials+not+set", appUrl)
    )
  }

  try {
    const redirectUri = `${appUrl}/api/v1/auth/callback/youtube/login`

    // Exchange code for tokens (includes id_token with OpenID scopes)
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

    // Fetch Google user profile (email, name, picture)
    const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${access_token}` },
    })
    const userInfo = await userInfoRes.json()
    if (userInfo.error) throw new Error(`Failed to fetch Google profile: ${userInfo.error}`)

    const googleEmail: string = userInfo.email
    const googleName: string = userInfo.name || userInfo.email
    const googlePicture: string | null = userInfo.picture || null
    const googleSub: string = userInfo.sub

    // Find or create user
    let user = googleEmail
      ? await queryOne<{ id: string; email: string; name: string; avatar_url: string | null; role: string }>(
          "SELECT id, email, name, avatar_url, role FROM users WHERE email = $1",
          [googleEmail.toLowerCase()]
        )
      : null

    if (!user) {
      const email = googleEmail || `yt_${googleSub}@vibesocial.app`
      const randomPassword = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)
      const passwordHash = await hashPassword(randomPassword)

      const rows = await query<{ id: string; email: string; name: string; avatar_url: string | null; role: string }>(
        `INSERT INTO users (email, name, password_hash, avatar_url, role)
         VALUES ($1, $2, $3, $4, 'owner')
         ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, avatar_url = COALESCE(users.avatar_url, EXCLUDED.avatar_url)
         RETURNING id, email, name, avatar_url, role`,
        [email.toLowerCase(), googleName, passwordHash, googlePicture]
      )
      user = rows[0]
    }

    // Fetch YouTube channel details
    const channelResponse = await fetch(
      "https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true",
      { headers: { Authorization: `Bearer ${access_token}` } }
    )
    const channelData = await channelResponse.json()

    if (!channelData.error && channelData.items?.length) {
      const channel = channelData.items[0]
      const snippet = channel.snippet
      const statistics = channel.statistics

      const channelId: string = channel.id
      const displayName: string = snippet.title || channelId
      const username: string = snippet.customUrl ? `@${snippet.customUrl.replace(/^@/, "")}` : `@${channelId}`
      const ytAvatarUrl: string | null = snippet.thumbnails?.default?.url || null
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
        [user.id, `youtube_${channelId}`, username, displayName, ytAvatarUrl, subscriberCount, storedToken, channelId]
      )
    }
    // If no YouTube channel found we still log the user in — they can connect later

    const jwtToken = await signToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role as "owner" | "admin" | "member",
      avatarUrl: user.avatar_url ?? undefined,
    })

    await Promise.all([
      persistUserToken(user.id, jwtToken),
      ensureStorageKey(user.id),
    ])

    const response = NextResponse.redirect(new URL("/dashboard", appUrl))
    response.cookies.set("auth_token", jwtToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    })
    return response
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "YouTube authentication failed"
    return NextResponse.redirect(
      new URL(`/login?error=yt_auth_failed&message=${encodeURIComponent(message)}`, appUrl)
    )
  }
}
