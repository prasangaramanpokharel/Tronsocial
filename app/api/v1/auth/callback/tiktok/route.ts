import { NextRequest, NextResponse } from "next/server"
import { query } from "@/lib/db"
import { verifyToken } from "@/lib/auth"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get("code")
  const error = searchParams.get("error")
  const errorDescription = searchParams.get("error_description")
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"

  const authToken = request.cookies.get("auth_token")?.value
  if (!authToken) {
    return NextResponse.redirect(
      new URL(`/login?error=unauthorized`, appUrl)
    )
  }

  let userId: string
  try {
    const payload = await verifyToken(authToken)
    if (!payload) {
      return NextResponse.redirect(
        new URL(`/login?error=invalid_token`, appUrl)
      )
    }
    userId = payload.sub
  } catch {
    return NextResponse.redirect(
      new URL(`/login?error=invalid_token`, appUrl)
    )
  }

  if (error) {
    return NextResponse.redirect(
      new URL(`/dashboard/accounts?error=${encodeURIComponent(error)}&message=${encodeURIComponent(errorDescription || "TikTok connection failed")}`, appUrl)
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
    const redirectUri = `${appUrl}/api/v1/auth/callback/tiktok`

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

    const profileRes = await fetch(
      "https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,display_name,avatar_url",
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    )
    const profileData = await profileRes.json()
    if (profileData.error) throw new Error(profileData.error_description || "Profile fetch failed")

    const userData = profileData.data?.user
    const tiktokId: string = userData?.open_id
    const tiktokUsername: string = userData?.display_name || `tiktok_${tiktokId}`
    const tiktokAvatar: string | null = userData?.avatar_url || null

    await query(
      `INSERT INTO social_accounts (user_id, account_id, platform, username, display_name, avatar_url, access_token, connection_status)
       VALUES ($1, $2, 'tiktok', $3, $4, $5, $6, 'connected')
       ON CONFLICT (account_id) DO UPDATE SET
         access_token = EXCLUDED.access_token,
         display_name = EXCLUDED.display_name,
         avatar_url = COALESCE(social_accounts.avatar_url, EXCLUDED.avatar_url),
         connection_status = 'connected',
         last_synced_at = NOW()`,
      [userId, `tiktok_${tiktokId}`, tiktokUsername, tiktokUsername, tiktokAvatar, accessToken]
    )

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
