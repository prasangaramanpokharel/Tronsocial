import { NextRequest, NextResponse } from "next/server"
import { createHmac } from "crypto"

/**
 * Instagram OAuth 2.0 callback handler
 *
 * Instagram Business / Creator accounts are connected through the Facebook
 * OAuth dialog (same App ID). The flow is:
 *
 *  1. Facebook redirects here with ?code=...
 *  2. Exchange the code for a user access token
 *  3. Fetch the user's Facebook Pages (me/accounts)
 *  4. For each Page, look up the linked Instagram Business Account
 *  5. Fetch the IG account profile (followers, username, avatar)
 *  6. Encode all IG accounts and redirect to the dashboard
 *
 * Required env vars:
 *   NEXT_PUBLIC_FACEBOOK_APP_ID  — Facebook / Instagram App ID
 *   FACEBOOK_APP_SECRET          — Facebook App Secret
 *   NEXT_PUBLIC_APP_URL          — e.g. http://localhost:3000
 */

function appsecretProof(accessToken: string, appSecret: string): string {
  return createHmac("sha256", appSecret).update(accessToken).digest("hex")
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get("code")
  const error = searchParams.get("error")
  const errorDescription = searchParams.get("error_description")

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"

  if (error) {
    console.error("Instagram OAuth error:", error, errorDescription)
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=${encodeURIComponent(error)}&message=${encodeURIComponent(
          errorDescription || "Instagram authentication failed"
        )}`,
        request.url
      )
    )
  }

  if (!code) {
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=no_code&message=${encodeURIComponent(
          "No authorization code received from Facebook/Instagram"
        )}`,
        request.url
      )
    )
  }

  try {
    const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
    const appSecret = process.env.FACEBOOK_APP_SECRET
    const redirectUri = `${appUrl}/api/auth/callback/instagram`

    if (!appId || !appSecret) {
      throw new Error(
        "Facebook/Instagram credentials not configured. Set NEXT_PUBLIC_FACEBOOK_APP_ID and FACEBOOK_APP_SECRET."
      )
    }

    // ─── Step 1: Exchange code for user access token ─────────────────────────
    const tokenUrl =
      `https://graph.facebook.com/v18.0/oauth/access_token` +
      `?client_id=${appId}&client_secret=${appSecret}` +
      `&code=${code}&redirect_uri=${encodeURIComponent(redirectUri)}`

    const tokenRes = await fetch(tokenUrl)
    const tokenData = await tokenRes.json()

    if (tokenData.error) {
      throw new Error(tokenData.error.message || "Failed to exchange code for token")
    }

    const userToken: string = tokenData.access_token
    const proof = appsecretProof(userToken, appSecret)

    // ─── Step 2: Get the user's Facebook Pages ────────────────────────────────
    const pagesRes = await fetch(
      `https://graph.facebook.com/v18.0/me/accounts` +
        `?fields=id,name,access_token` +
        `&access_token=${userToken}&appsecret_proof=${proof}`
    )
    const pagesData = await pagesRes.json()

    if (pagesData.error) {
      throw new Error(pagesData.error.message || "Failed to fetch Facebook Pages")
    }

    const pages: any[] = pagesData.data || []

    if (pages.length === 0) {
      throw new Error(
        "No Facebook Pages found. Instagram Business accounts must be linked to a Facebook Page."
      )
    }

    // ─── Step 3: For each Page, find the linked Instagram Business Account ────
    const igAccounts: any[] = []

    for (const page of pages) {
      const pageProof = appsecretProof(page.access_token, appSecret)

      // Check if this Page has a linked IG account
      const igLinkRes = await fetch(
        `https://graph.facebook.com/v18.0/${page.id}` +
          `?fields=instagram_business_account` +
          `&access_token=${page.access_token}&appsecret_proof=${pageProof}`
      )
      const igLinkData = await igLinkRes.json()

      if (igLinkData.error || !igLinkData.instagram_business_account?.id) {
        // This page has no linked IG account — skip
        continue
      }

      const igUserId = igLinkData.instagram_business_account.id

      // ─── Step 4: Fetch IG account details ────────────────────────────────
      const igProfileRes = await fetch(
        `https://graph.facebook.com/v18.0/${igUserId}` +
          `?fields=id,name,username,profile_picture_url,followers_count,biography` +
          `&access_token=${page.access_token}&appsecret_proof=${pageProof}`
      )
      const igProfile = await igProfileRes.json()

      if (igProfile.error) {
        console.warn(`Failed to fetch IG profile for ${igUserId}:`, igProfile.error.message)
        continue
      }

      igAccounts.push({
        igUserId: igProfile.id,
        username: igProfile.username || igProfile.name,
        displayName: igProfile.name,
        avatarUrl: igProfile.profile_picture_url || null,
        followersCount: igProfile.followers_count || 0,
        biography: igProfile.biography || "",
        // Each IG account is accessed using the linked Page's access token
        pageAccessToken: page.access_token,
        pageId: page.id,
        pageName: page.name,
      })
    }

    if (igAccounts.length === 0) {
      throw new Error(
        "No Instagram Business or Creator accounts found. " +
          "Make sure your Instagram account is a Business or Creator account " +
          "and is linked to a Facebook Page."
      )
    }

    const accountData = {
      platform: "instagram",
      accounts: igAccounts,
    }

    const encodedData = encodeURIComponent(JSON.stringify(accountData))

    return NextResponse.redirect(
      new URL(`/dashboard/accounts?success=true&data=${encodedData}`, request.url)
    )
  } catch (err: any) {
    console.error("Instagram OAuth callback error:", err)
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=callback_failed&message=${encodeURIComponent(
          err.message || "Instagram authentication failed"
        )}`,
        request.url
      )
    )
  }
}
