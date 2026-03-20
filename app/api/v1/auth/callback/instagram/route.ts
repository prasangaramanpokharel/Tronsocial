import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { exchangeFacebookCode } from "@/lib/oauth/facebook"
import { createHmac } from "crypto"
import { redisCache } from "@/lib/upstash/upstash"
import { checkAccountLimit } from "@/lib/featureGate"

function appSecretProof(token: string, secret: string): string {
  return createHmac("sha256", secret).update(token).digest("hex")
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get("code")
  const error = searchParams.get("error")
  const errorDescription = searchParams.get("error_description")
  const appUrl = process.env.NEXT_PUBLIC_APP_URL!

  if (error) {
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=${encodeURIComponent(error)}&message=${encodeURIComponent(errorDescription || "Instagram authentication failed")}`,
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

  const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
  const appSecret = process.env.FACEBOOK_APP_SECRET
  if (!appId || !appSecret) {
    return NextResponse.redirect(
      new URL("/dashboard/accounts?error=ig_not_configured&message=Facebook+App+credentials+not+set", appUrl)
    )
  }

  try {
    const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/auth/callback/instagram`

    const { accessToken: userAccessToken } = await exchangeFacebookCode(code, redirectUri)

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

    const proof = appSecretProof(userAccessToken, appSecret)
    const pagesRes = await fetch(
      `https://graph.facebook.com/v18.0/me/accounts?fields=id,name,access_token,instagram_business_account&access_token=${userAccessToken}&appsecret_proof=${proof}`
    )
    const pagesData = await pagesRes.json()
    if (pagesData.error) throw new Error(pagesData.error.message)

    const pages: Array<{
      id: string
      name: string
      access_token: string
      instagram_business_account?: { id: string }
    }> = pagesData.data || []

    const igAccounts: Array<{ igUserId: string; pageName: string; pageAccessToken: string }> = []

    for (const page of pages) {
      if (page.instagram_business_account?.id) {
        igAccounts.push({
          igUserId: page.instagram_business_account.id,
          pageName: page.name,
          pageAccessToken: page.access_token,
        })
      }
    }

    if (igAccounts.length === 0) {
      return NextResponse.redirect(
        new URL(
          "/dashboard/accounts?error=no_ig_account&message=No+Instagram+Business+account+linked+to+your+Facebook+Pages",
          appUrl
        )
      )
    }

    for (const igAccount of igAccounts) {
      const pageProof = appSecretProof(igAccount.pageAccessToken, appSecret)
      const igProfileRes = await fetch(
        `https://graph.facebook.com/v18.0/${igAccount.igUserId}?fields=id,name,username,profile_picture_url,followers_count&access_token=${igAccount.pageAccessToken}&appsecret_proof=${pageProof}`
      )
      const igProfile = await igProfileRes.json()
      if (igProfile.error) continue

      const displayName: string = igProfile.name || igProfile.username || igAccount.pageName
      const username: string = igProfile.username ? `@${igProfile.username}` : `@${igAccount.igUserId}`
      const avatarUrl: string | null = igProfile.profile_picture_url || null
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
        [
          payload.sub,
          `instagram_${igAccount.igUserId}`,
          username,
          displayName,
          avatarUrl,
          followersCount,
          igAccount.pageAccessToken,
          igAccount.igUserId,
        ]
      )
    }

    // Invalidate the accounts cache so the UI updates immediately
    await redisCache.delete(`accounts:${payload.sub}`)

    return NextResponse.redirect(new URL("/dashboard/accounts?success=true", appUrl))
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Instagram authentication failed"
    return NextResponse.redirect(
      new URL(`/dashboard/accounts?error=ig_callback_failed&message=${encodeURIComponent(message)}`, appUrl)
    )
  }
}
