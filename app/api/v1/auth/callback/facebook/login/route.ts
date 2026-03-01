import { NextRequest, NextResponse } from "next/server"
import { query, queryOne } from "@/lib/db"
import { hashPassword, signToken } from "@/lib/auth"
import { persistUserToken, ensureStorageKey } from "@/lib/storage-auth"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get("code")
  const error = searchParams.get("error")
  const errorDescription = searchParams.get("error_description")
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"

  if (error) {
    return NextResponse.redirect(
      new URL(`/login?error=${encodeURIComponent(error)}&message=${encodeURIComponent(errorDescription || "Authentication failed")}`, appUrl)
    )
  }

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=no_code", appUrl))
  }

  const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
  const appSecret = process.env.FACEBOOK_APP_SECRET
  if (!appId || !appSecret) {
    return NextResponse.redirect(new URL("/login?error=fb_not_configured", appUrl))
  }

  try {
    const redirectUri = "https://factorysoftwareai.com/auth/facebook/callback"

    const tokenRes = await fetch(
      `https://graph.facebook.com/v18.0/oauth/access_token?client_id=${appId}&client_secret=${appSecret}&code=${code}&redirect_uri=${encodeURIComponent(redirectUri)}`
    )
    const tokenData = await tokenRes.json()
    if (tokenData.error) throw new Error(tokenData.error.message)

    const accessToken: string = tokenData.access_token

    const profileRes = await fetch(
      `https://graph.facebook.com/v18.0/me?fields=id,name,email,picture.type(large)&access_token=${accessToken}`
    )
    const profileData = await profileRes.json()
    if (profileData.error) throw new Error(profileData.error.message)

    const fbEmail: string | null = profileData.email || null
    const fbName: string = profileData.name
    const fbId: string = profileData.id
    const avatarUrl: string | null = profileData.picture?.data?.url || null

    let user = fbEmail
      ? await queryOne<{ id: string; email: string; name: string; avatar_url: string | null; role: string }>(
          "SELECT id, email, name, avatar_url, role FROM users WHERE email = $1",
          [fbEmail.toLowerCase()]
        )
      : null

    if (!user) {
      const email = fbEmail || `fb_${fbId}@vibesocial.app`
      const randomPassword = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)
      const passwordHash = await hashPassword(randomPassword)

      const rows = await query<{ id: string; email: string; name: string; avatar_url: string | null; role: string }>(
        `INSERT INTO users (email, name, password_hash, avatar_url, role)
         VALUES ($1, $2, $3, $4, 'owner')
         ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, avatar_url = COALESCE(users.avatar_url, EXCLUDED.avatar_url)
         RETURNING id, email, name, avatar_url, role`,
        [email.toLowerCase(), fbName, passwordHash, avatarUrl]
      )
      user = rows[0]
    }

    const pagesRes = await fetch(
      `https://graph.facebook.com/v18.0/me/accounts?fields=id,name,access_token,followers_count,picture.type(large)&access_token=${accessToken}`
    )
    const pagesData = await pagesRes.json()
    const pages: Array<{ id: string; name: string; access_token: string; followers_count?: number; picture?: { data?: { url?: string } } }> =
      pagesData.data || []

    if (pages.length === 0) {
      await query(
        `INSERT INTO social_accounts (user_id, account_id, platform, username, display_name, email, avatar_url, followers_count, access_token, connection_status)
         VALUES ($1, $2, 'facebook', $3, $4, $5, $6, 0, $7, 'connected')
         ON CONFLICT (account_id) DO UPDATE SET
           access_token = EXCLUDED.access_token,
           display_name = EXCLUDED.display_name,
           email = EXCLUDED.email,
           avatar_url = COALESCE(social_accounts.avatar_url, EXCLUDED.avatar_url),
           connection_status = 'connected',
           last_synced_at = NOW()`,
        [user.id, `facebook_${fbId}`, fbName, fbName, fbEmail, avatarUrl, accessToken]
      )
    } else {
      for (const page of pages) {
        const pageAvatarUrl = page.picture?.data?.url || null
        await query(
          `INSERT INTO social_accounts (user_id, account_id, platform, username, display_name, followers_count, avatar_url, access_token, page_id, connection_status)
           VALUES ($1, $2, 'facebook', $3, $4, $5, $6, $7, $8, 'connected')
           ON CONFLICT (account_id) DO UPDATE SET
             access_token = EXCLUDED.access_token,
             display_name = EXCLUDED.display_name,
             followers_count = EXCLUDED.followers_count,
             avatar_url = COALESCE(social_accounts.avatar_url, EXCLUDED.avatar_url),
             page_id = EXCLUDED.page_id,
             connection_status = 'connected',
             last_synced_at = NOW()`,
          [user.id, `facebook_${page.id}`, page.name, page.name, page.followers_count || 0, pageAvatarUrl, page.access_token, page.id]
        )
      }
    }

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
      new URL(`/login?error=fb_auth_failed&message=${encodeURIComponent(message)}`, appUrl)
    )
  }
}
