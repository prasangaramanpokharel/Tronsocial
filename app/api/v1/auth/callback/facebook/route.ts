import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get("code")
  const error = searchParams.get("error")
  const errorDescription = searchParams.get("error_description")
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"

  if (error) {
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=${encodeURIComponent(error)}&message=${encodeURIComponent(errorDescription || "Authentication failed")}`,
        request.url
      )
    )
  }

  if (!code) {
    return NextResponse.redirect(
      new URL("/dashboard/accounts?error=no_code&message=No+authorization+code+received", request.url)
    )
  }

  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) {
    return NextResponse.redirect(new URL("/login?error=session_expired", request.url))
  }

  try {
    const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
    const appSecret = process.env.FACEBOOK_APP_SECRET
    const redirectUri = "https://factorysoftwareai.com/auth/facebook/callback"

    if (!appId || !appSecret) throw new Error("Facebook app credentials not configured")

    const tokenUrl = `https://graph.facebook.com/v18.0/oauth/access_token?client_id=${appId}&client_secret=${appSecret}&code=${code}&redirect_uri=${encodeURIComponent(redirectUri)}`
    const tokenRes = await fetch(tokenUrl)
    const tokenData = await tokenRes.json()
    if (tokenData.error) throw new Error(tokenData.error.message)

    const accessToken: string = tokenData.access_token

    const profileRes = await fetch(
      `https://graph.facebook.com/v18.0/me?fields=id,name,email,picture.type(large)&access_token=${accessToken}`
    )
    const profileData = await profileRes.json()
    if (profileData.error) throw new Error(profileData.error.message)

    const pagesRes = await fetch(
      `https://graph.facebook.com/v18.0/me/accounts?fields=id,name,access_token,followers_count,picture.type(large)&access_token=${accessToken}`
    )
    const pagesData = await pagesRes.json()
    const pages: Array<{ id: string; name: string; access_token: string; followers_count?: number; picture?: { data?: { url?: string } } }> = pagesData.data || []

    if (pages.length === 0) {
      const userAvatarUrl = profileData.picture?.data?.url || null
      await query(
        `INSERT INTO social_accounts (user_id, account_id, platform, username, display_name, email, avatar_url, followers_count, access_token, connection_status)
         VALUES ($1, $2, 'facebook', $3, $4, $5, $6, 0, $7, 'connected')
         ON CONFLICT (account_id) DO UPDATE SET
           access_token = EXCLUDED.access_token,
           display_name = EXCLUDED.display_name,
           email = EXCLUDED.email,
           avatar_url = EXCLUDED.avatar_url,
           connection_status = 'connected'`,
        [
          payload.sub,
          `facebook_${profileData.id}`,
          profileData.name,
          profileData.name,
          profileData.email || null,
          userAvatarUrl,
          accessToken,
        ]
      )
    } else {
      for (const page of pages) {
        const avatarUrl = page.picture?.data?.url || null
        await query(
          `INSERT INTO social_accounts (user_id, account_id, platform, username, display_name, followers_count, avatar_url, access_token, page_id, connection_status)
           VALUES ($1, $2, 'facebook', $3, $4, $5, $6, $7, $8, 'connected')
           ON CONFLICT (account_id) DO UPDATE SET
             access_token = EXCLUDED.access_token,
             display_name = EXCLUDED.display_name,
             followers_count = EXCLUDED.followers_count,
             avatar_url = EXCLUDED.avatar_url,
             page_id = EXCLUDED.page_id,
             connection_status = 'connected'`,
          [
            payload.sub,
            `facebook_${page.id}`,
            page.name,
            page.name,
            page.followers_count || 0,
            avatarUrl,
            page.access_token,
            page.id,
          ]
        )
      }
    }

    return NextResponse.redirect(new URL("/dashboard/accounts?success=true", request.url))
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Authentication failed"
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=callback_failed&message=${encodeURIComponent(message)}`,
        request.url
      )
    )
  }
}
