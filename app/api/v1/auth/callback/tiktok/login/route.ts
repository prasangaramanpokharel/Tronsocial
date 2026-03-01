import { NextRequest, NextResponse } from "next/server"
import { query, queryOne } from "@/lib/db"
import { hashPassword, signToken } from "@/lib/auth"
import { persistUserToken, ensureStorageKey } from "@/lib/storage-auth"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get("code")
  const error = searchParams.get("error")
  const errorDescription = searchParams.get("error_description")
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "")

  if (error) {
    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(error)}&message=${encodeURIComponent(errorDescription || "Authentication failed")}`, appUrl)
    )
  }

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=no_code", appUrl))
  }

  const clientKey = process.env.NEXT_PUBLIC_TIKTOK_CLIENT_KEY
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET
  if (!clientKey || !clientSecret) {
    return NextResponse.redirect(new URL("/login?error=tiktok_not_configured", appUrl))
  }

  try {
    const redirectUri = `${appUrl}/api/v1/auth/callback/tiktok/login`

    const tokenRes = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_key: clientKey,
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }).toString(),
    })
    const tokenData = await tokenRes.json()
    if (tokenData.error) throw new Error(tokenData.error_description || "Token exchange failed")

    const accessToken: string = tokenData.access_token
    const refreshToken: string | null = tokenData.refresh_token || null
    const tokenExpiresAt: Date | null = tokenData.expires_in
      ? new Date(Date.now() + Number(tokenData.expires_in) * 1000)
      : null

    // open_id is returned in the token response itself
    const tiktokOpenId: string = tokenData.open_id

    const profileRes = await fetch(
      "https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,display_name,avatar_url",
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    )
    const profileData = await profileRes.json()
    if (profileData.error && profileData.error.code !== "ok") {
      throw new Error(profileData.error.message || "Profile fetch failed")
    }

    const userData = profileData.data?.user
    const tiktokId: string = userData?.open_id || tiktokOpenId
    const tiktokUsername: string = userData?.display_name || `tiktok_${tiktokId}`
    const tiktokAvatar: string | null = userData?.avatar_url || null

    let user = await queryOne<{ id: string; email: string; name: string; avatar_url: string | null; role: string }>(
      "SELECT id, email, name, avatar_url, role FROM users WHERE email LIKE $1",
      [`%tiktok_${tiktokId}%`]
    )

    if (!user) {
      const email = `tiktok_${tiktokId}@vibesocial.app`
      const randomPassword = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)
      const passwordHash = await hashPassword(randomPassword)

      const rows = await query<{ id: string; email: string; name: string; avatar_url: string | null; role: string }>(
        `INSERT INTO users (email, name, password_hash, avatar_url, role)
         VALUES ($1, $2, $3, $4, 'owner')
         ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, avatar_url = COALESCE(users.avatar_url, EXCLUDED.avatar_url)
         RETURNING id, email, name, avatar_url, role`,
        [email.toLowerCase(), tiktokUsername, passwordHash, tiktokAvatar]
      )
      user = rows[0]
    }

    await query(
      `INSERT INTO social_accounts (user_id, account_id, platform, username, display_name, avatar_url, access_token, refresh_token, token_expires_at, connection_status)
       VALUES ($1, $2, 'tiktok', $3, $4, $5, $6, $7, $8, 'connected')
       ON CONFLICT (account_id) DO UPDATE SET
         access_token = EXCLUDED.access_token,
         refresh_token = EXCLUDED.refresh_token,
         token_expires_at = EXCLUDED.token_expires_at,
         display_name = EXCLUDED.display_name,
         avatar_url = COALESCE(social_accounts.avatar_url, EXCLUDED.avatar_url),
         connection_status = 'connected',
         last_synced_at = NOW()`,
      [user.id, `tiktok_${tiktokId}`, tiktokUsername, tiktokUsername, tiktokAvatar, accessToken, refreshToken, tokenExpiresAt]
    )

    const jwtToken = await signToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role as "owner" | "admin" | "member",
      avatarUrl: user.avatar_url ?? undefined,
    })

    // Persist latest token and provision storage key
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
    const message = err instanceof Error ? err.message : "Authentication failed"
    return NextResponse.redirect(
      new URL(`/login?error=tiktok_auth_failed&message=${encodeURIComponent(message)}`, appUrl)
    )
  }
}
