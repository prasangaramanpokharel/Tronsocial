import { NextRequest, NextResponse } from "next/server"
import { createHmac } from "crypto"

/**
 * Generates the appsecret_proof required for server-side Facebook Graph API calls.
 * appsecret_proof = HMAC-SHA256(access_token, app_secret) as hex
 */
function getAppSecretProof(accessToken: string, appSecret: string): string {
  return createHmac("sha256", appSecret).update(accessToken).digest("hex")
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get("code")
  const error = searchParams.get("error")
  const errorDescription = searchParams.get("error_description")

  // Handle OAuth errors
  if (error) {
    console.error("Facebook OAuth error:", error, errorDescription)
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=${encodeURIComponent(error)}&message=${encodeURIComponent(errorDescription || "Authentication failed")}`,
        request.url
      )
    )
  }

  // Validate code
  if (!code) {
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=no_code&message=${encodeURIComponent("No authorization code received")}`,
        request.url
      )
    )
  }

  try {
    // Exchange authorization code for access token
    const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
    const appSecret = process.env.FACEBOOK_APP_SECRET
    const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/auth/callback/facebook`

    if (!appId || !appSecret) {
      throw new Error("Facebook app credentials not configured")
    }

    const tokenUrl = `https://graph.facebook.com/v18.0/oauth/access_token?client_id=${appId}&client_secret=${appSecret}&code=${code}&redirect_uri=${encodeURIComponent(redirectUri)}`

    const tokenResponse = await fetch(tokenUrl)
    const tokenData = await tokenResponse.json()

    if (tokenData.error) {
      throw new Error(tokenData.error.message || "Failed to exchange code for token")
    }

    const accessToken = tokenData.access_token
    const appSecretProof = getAppSecretProof(accessToken, appSecret!)

    // Get user's Facebook profile
    const profileResponse = await fetch(
      `https://graph.facebook.com/v18.0/me?fields=id,name,email&access_token=${accessToken}&appsecret_proof=${appSecretProof}`
    )
    const profileData = await profileResponse.json()

    if (profileData.error) {
      throw new Error(profileData.error.message || "Failed to fetch profile")
    }

    // Get user's Facebook Pages (most common use case for social media management)
    const pagesResponse = await fetch(
      `https://graph.facebook.com/v18.0/me/accounts?fields=id,name,access_token,followers_count,picture&access_token=${accessToken}&appsecret_proof=${appSecretProof}`
    )
    const pagesData = await pagesResponse.json()

    // Store the account data in localStorage via a redirect with data
    // In a production app, you'd store this in a database
    const accountData = {
      platform: "facebook",
      userId: profileData.id,
      userName: profileData.name,
      userEmail: profileData.email,
      accessToken: accessToken,
      pages: pagesData.data || [],
    }

    // Encode account data to pass to frontend
    const encodedData = encodeURIComponent(JSON.stringify(accountData))

    // Redirect to a success page that will handle storing the data
    return NextResponse.redirect(
      new URL(`/dashboard/accounts?success=true&data=${encodedData}`, request.url)
    )
  } catch (error: any) {
    console.error("Facebook OAuth callback error:", error)
    return NextResponse.redirect(
      new URL(
        `/dashboard/accounts?error=callback_failed&message=${encodeURIComponent(error.message || "Authentication failed")}`,
        request.url
      )
    )
  }
}
