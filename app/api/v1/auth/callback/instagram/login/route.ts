import { NextRequest, NextResponse } from "next/server"
import { createHmac } from "crypto"
import { query, queryOne } from "@/lib/db"
import { hashPassword, signToken } from "@/lib/auth"
import { persistUserToken, ensureStorageKey } from "@/lib/storage-auth"
import { exchangeFacebookCode } from "@/lib/passport-facebook"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get("code")
  const error = searchParams.get("error")
  const errorDescription = searchParams.get("error_description")
  const appUrl = process.env.NEXT_PUBLIC_APP_URL!

  if (error) {
    return NextResponse.redirect(
      new URL(
        `/login?error=${encodeURIComponent(error)}&message=${encodeURIComponent(errorDescription || "Instagram authentication failed")}`,
        appUrl
      )
    )
  }

  if (!code) {
    return NextResponse.redirect(new URL("/login?error=no_code", appUrl))
  }

  try {
    const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/auth/callback/instagram/login`

    const { accessToken: userAccessToken, profile } = await exchangeFacebookCode(code, redirectUri)

    const fbEmail = profile.email
    const fbName = profile.displayName
    const fbId = profile.id
    const avatarUrl = profile.avatarUrl

    let user = fbEmail
      ? await queryOne<{ id: string; email: string; name: string; avatar_url: string | null; role: string }>(
          "SELECT id, email, name, avatar_url, role FROM users WHERE email = $1",
          [fbEmail.toLowerCase()]
        )
      : null

    if (!user) {
      const email = fbEmail || `ig_${fbId}@vibesocial.app`
      const randomPassword = Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)
      const passwordHash = await hashPassword(randomPassword)

      const rows = await query<{ id: string; email: string; name: string; avatar_url: string | null; role: string }>(
        `INSERT INTO users (email, name, password_hash, avatar_url, role)
         VALUES ($1, $2, $3, $4, 'owner')
         ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, avatar_url = COALESCE(users.avatar_url, EXCLUDED.avatar_url)
         RETURNING id, email, name, avatar_url, role`,
        [(fbEmail || `ig_${fbId}@vibesocial.app`).toLowerCase(), fbName, passwordHash, avatarUrl]
      )
      user = rows[0]
    }

    const appSecret = process.env.FACEBOOK_APP_SECRET
    if (!appSecret) {
      return NextResponse.redirect(
        new URL("/login?error=ig_not_configured&message=Facebook+App+credentials+not+set", appUrl)
      )
    }
    const appsecretProof = createHmac("sha256", appSecret).update(userAccessToken).digest("hex")
    const pagesRes = await fetch(
      `https://graph.facebook.com/v18.0/me/accounts?fields=id,name,access_token,instagram_business_account&access_token=${userAccessToken}&appsecret_proof=${appsecretProof}`
    )
    const pagesData = await pagesRes.json()
    if (pagesData.error) throw new Error(pagesData.error.message)

    const pages: Array<{
      id: string
      name: string
      access_token: string
      instagram_business_account?: { id: string }
    }> = pagesData.data || []

    for (const page of pages) {
      if (!page.instagram_business_account?.id) continue

      const igUserId = page.instagram_business_account.id
      const igProfileRes = await fetch(
        `https://graph.facebook.com/v18.0/${igUserId}?fields=id,name,username,profile_picture_url,followers_count&access_token=${page.access_token}`
      )
      const igProfile = await igProfileRes.json()
      if (igProfile.error) continue

      const displayName: string = igProfile.name || igProfile.username || page.name
      const username: string = igProfile.username ? `@${igProfile.username}` : `@${igUserId}`
      const igAvatarUrl: string | null = igProfile.profile_picture_url || null
      const followersCount: number = igProfile.followers_count || 0

      await query(
        `INSERT INTO social_accounts (user_id, account_id, platform, username, display_name, avatar_url, followers_count, access_token, page_id, connection_status)
         VALUES ($1, $2, 'instagram', $3, $4, $5, $6, $7, $8, 'connected')
         ON CONFLICT (account_id) DO UPDATE SET
           access_token = EXCLUDED.access_token,
           display_name = EXCLUDED.display_name,
           username = EXCLUDED.username,
           followers_count = EXCLUDED.followers_count,
           avatar_url = COALESCE(social_accounts.avatar_url, EXCLUDED.avatar_url),
           page_id = EXCLUDED.page_id,
           connection_status = 'connected',
           last_synced_at = NOW()`,
        [user.id, `instagram_${igUserId}`, username, displayName, igAvatarUrl, followersCount, page.access_token, igUserId]
      )
    }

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
    const message = err instanceof Error ? err.message : "Instagram authentication failed"
    return NextResponse.redirect(
      new URL(`/login?error=ig_auth_failed&message=${encodeURIComponent(message)}`, appUrl)
    )
  }
}
