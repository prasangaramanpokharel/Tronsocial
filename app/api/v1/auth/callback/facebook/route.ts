import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { exchangeFacebookCode, getFacebookPages } from "@/lib/oauth/facebook"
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
        `/dashboard/accounts?error=${encodeURIComponent(error)}&message=${encodeURIComponent(errorDescription || "Authentication failed")}`,
        appUrl
      )
    )
  }

  if (!code) {
    return NextResponse.redirect(
      new URL("/dashboard/accounts?error=no_code&message=No+authorization+code+received", appUrl)
    )
  }

  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) {
    return NextResponse.redirect(new URL("/login?error=session_expired", appUrl))
  }

  try {
    const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/auth/callback/facebook`

    const { accessToken, profile } = await exchangeFacebookCode(code, redirectUri)

    const pages = await getFacebookPages(accessToken)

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

    if (pages.length === 0) {
      await query(
        `INSERT INTO social_accounts (user_id, account_id, platform, username, display_name, email, avatar_url, followers_count, access_token, connection_status)
         VALUES ($1, $2, 'facebook', $3, $4, $5, $6, 0, $7, 'connected')
         ON CONFLICT (account_id) DO UPDATE SET
           access_token = EXCLUDED.access_token,
           display_name = EXCLUDED.display_name,
           email = EXCLUDED.email,
           avatar_url = EXCLUDED.avatar_url,
           connection_status = 'connected',
           last_synced_at = NOW()`,
        [
          payload.sub,
          `facebook_${profile.id}`,
          profile.displayName,
          profile.displayName,
          profile.email || null,
          profile.avatarUrl,
          accessToken,
        ]
      )
    } else {
      for (const page of pages) {
        await query(
          `INSERT INTO social_accounts (user_id, account_id, platform, username, display_name, followers_count, avatar_url, access_token, page_id, connection_status)
           VALUES ($1, $2, 'facebook', $3, $4, $5, $6, $7, $8, 'connected')
           ON CONFLICT (account_id) DO UPDATE SET
             access_token = EXCLUDED.access_token,
             display_name = EXCLUDED.display_name,
             followers_count = EXCLUDED.followers_count,
             avatar_url = EXCLUDED.avatar_url,
             page_id = EXCLUDED.page_id,
             connection_status = 'connected',
             last_synced_at = NOW()`,
          [
            payload.sub,
            `facebook_${page.id}`,
            page.name,
            page.name,
            page.followers_count,
            page.avatarUrl,
            page.access_token,
            page.id,
          ]
        )
      }
    }

    // Invalidate the accounts cache so the UI updates immediately
    await redisCache.delete(`accounts:${payload.sub}`)

    return NextResponse.redirect(new URL("/dashboard/accounts?success=true", appUrl))
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Authentication failed"
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=callback_failed&message=${encodeURIComponent(message)}`,
        appUrl
      )
    )
  }
}
