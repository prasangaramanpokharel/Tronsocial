import { NextRequest, NextResponse } from "next/server"
import { query } from "@/lib/db"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { redisCache } from "@/lib/upstash/upstash"
import { checkAccountLimit } from "@/lib/featureGate"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get("code")
  const error = searchParams.get("error")
  const errorDescription = searchParams.get("error_description")
  const appUrl = process.env.NEXT_PUBLIC_APP_URL!

  const authToken = getTokenFromRequest(request)
  if (!authToken) {
    return NextResponse.redirect(new URL(`/login?error=unauthorized`, appUrl))
  }

  let userId: string
  try {
    const payload = await verifyToken(authToken)
    if (!payload) {
      return NextResponse.redirect(new URL(`/login?error=invalid_token`, appUrl))
    }
    userId = payload.sub
  } catch {
    return NextResponse.redirect(new URL(`/login?error=invalid_token`, appUrl))
  }

  if (error) {
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=${encodeURIComponent(error)}&message=${encodeURIComponent(errorDescription || "TikTok connection failed")}`,
        appUrl
      )
    )
  }

  if (!code) {
    return NextResponse.redirect(new URL("/dashboard/accounts?error=no_code", appUrl))
  }

  const clientKey = process.env.NEXT_PUBLIC_TIKTOK_CLIENT_KEY
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET
  if (!clientKey || !clientSecret) {
    return NextResponse.redirect(new URL("/dashboard/accounts?error=tiktok_not_configured", appUrl))
  }

  try {
    const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/auth/callback/tiktok`

    // Check account limit before proceeding
    const accountLimitCheck = await checkAccountLimit(userId)
    if (!accountLimitCheck.allowed) {
      return NextResponse.redirect(
        new URL(
          `/dashboard/accounts?error=account_limit&message=${encodeURIComponent(`Your ${accountLimitCheck.planName} plan allows ${accountLimitCheck.limit} connected account${accountLimitCheck.limit === 1 ? '' : 's'}. You currently have ${accountLimitCheck.used} account${accountLimitCheck.used === 1 ? '' : 's'} connected.`)}&planName=${accountLimitCheck.planName}&limit=${accountLimitCheck.limit}&used=${accountLimitCheck.used}`,
          appUrl
        )
      )
    }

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
    const tiktokOpenId: string = tokenData.open_id

    const profileRes = await fetch(
      "https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,display_name,avatar_url,follower_count,following_count",
      { headers: { Authorization: `Bearer ${accessToken}` } }
    )
    const profileData = await profileRes.json()
    if (profileData.error && profileData.error.code !== "ok") {
      throw new Error(profileData.error.message || "Profile fetch failed")
    }

    const userData = profileData.data?.user
    const tiktokId: string = userData?.open_id || tiktokOpenId
    const tiktokUsername: string = userData?.display_name || `tiktok_${tiktokId}`
    const tiktokAvatar: string | null = userData?.avatar_url || null
    const followersCount: number = userData?.follower_count || 0
    const accountId = `tiktok_${tiktokId}`

    await query(
      `INSERT INTO social_accounts (user_id, account_id, platform, username, display_name, avatar_url, followers_count, access_token, refresh_token, token_expires_at, connection_status)
       VALUES ($1, $2, 'tiktok', $3, $4, $5, $6, $7, $8, $9, 'connected')
       ON CONFLICT (account_id) DO UPDATE SET
         user_id = EXCLUDED.user_id,
         access_token = EXCLUDED.access_token,
         refresh_token = EXCLUDED.refresh_token,
         token_expires_at = EXCLUDED.token_expires_at,
         display_name = EXCLUDED.display_name,
         followers_count = EXCLUDED.followers_count,
         avatar_url = COALESCE(EXCLUDED.avatar_url, social_accounts.avatar_url),
         connection_status = 'connected',
         last_synced_at = NOW()`,
      [userId, accountId, tiktokUsername, tiktokUsername, tiktokAvatar, followersCount, accessToken, refreshToken, tokenExpiresAt]
    )

    // Invalidate the accounts cache so the UI updates immediately
    await redisCache.delete(`accounts:${userId}`)

    return NextResponse.redirect(
      new URL("/dashboard/accounts?success=true&message=TikTok account connected successfully", appUrl)
    )
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Connection failed"
    return NextResponse.redirect(
      new URL(`/dashboard/accounts?error=tiktok_connect_failed&message=${encodeURIComponent(message)}`, appUrl)
    )
  }
}
