import { createHmac } from "crypto"

export interface FacebookProfile {
  id: string
  displayName: string
  email: string | null
  avatarUrl: string | null
}

export interface FacebookPage {
  id: string
  name: string
  access_token: string
  followers_count: number
  avatarUrl: string | null
}

export interface FacebookAuthResult {
  accessToken: string
  refreshToken: string | null
  profile: FacebookProfile
}

/**
 * Exchange an authorization code for an access token + user profile.
 * Uses the Graph API directly — no passport.js strategy needed.
 */
export async function exchangeFacebookCode(
  code: string,
  redirectUri: string
): Promise<FacebookAuthResult> {
  const clientId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
  const clientSecret = process.env.FACEBOOK_APP_SECRET

  if (!clientId || !clientSecret) {
    throw new Error("Facebook app credentials not configured")
  }

  // Step 1: Exchange code for access token
  const tokenUrl = new URL("https://graph.facebook.com/v18.0/oauth/access_token")
  tokenUrl.searchParams.set("client_id", clientId)
  tokenUrl.searchParams.set("client_secret", clientSecret)
  tokenUrl.searchParams.set("redirect_uri", redirectUri)
  tokenUrl.searchParams.set("code", code)

  const tokenRes = await fetch(tokenUrl.toString())
  const tokenData = await tokenRes.json()

  if (tokenData.error) {
    throw new Error(tokenData.error.message || "Failed to exchange code for token")
  }

  const accessToken: string = tokenData.access_token
  if (!accessToken) throw new Error("No access_token in Facebook response")

  // Step 2: Get user profile
  const appsecretProof = createHmac("sha256", clientSecret).update(accessToken).digest("hex")

  const profileUrl = new URL("https://graph.facebook.com/v18.0/me")
  profileUrl.searchParams.set("fields", "id,name,email,picture.type(large)")
  profileUrl.searchParams.set("access_token", accessToken)
  profileUrl.searchParams.set("appsecret_proof", appsecretProof)

  const profileRes = await fetch(profileUrl.toString())
  const profileData = await profileRes.json()

  if (profileData.error) {
    throw new Error(profileData.error.message || "Failed to fetch Facebook profile")
  }

  return {
    accessToken,
    refreshToken: null, // Facebook doesn't issue refresh tokens for standard OAuth
    profile: {
      id: profileData.id as string,
      displayName: (profileData.name as string) || "",
      email: (profileData.email as string | undefined) ?? null,
      avatarUrl: (profileData.picture?.data?.url as string | undefined) ?? null,
    },
  }
}

/**
 * Fetch all Facebook Pages managed by the user.
 */
export async function getFacebookPages(accessToken: string): Promise<FacebookPage[]> {
  const appSecret = process.env.FACEBOOK_APP_SECRET
  if (!appSecret) throw new Error("FACEBOOK_APP_SECRET not configured")

  const appsecretProof = createHmac("sha256", appSecret).update(accessToken).digest("hex")

  const url = new URL("https://graph.facebook.com/v18.0/me/accounts")
  url.searchParams.set("fields", "id,name,access_token,followers_count,picture.type(large)")
  url.searchParams.set("access_token", accessToken)
  url.searchParams.set("appsecret_proof", appsecretProof)

  const res = await fetch(url.toString())
  const data = await res.json()
  if (data.error) throw new Error(data.error.message || "Failed to fetch Facebook pages")

  const pages: FacebookPage[] = (data.data || []).map(
    (p: {
      id: string
      name: string
      access_token: string
      followers_count?: number
      picture?: { data?: { url?: string } }
    }) => ({
      id: p.id,
      name: p.name,
      access_token: p.access_token,
      followers_count: p.followers_count || 0,
      avatarUrl: p.picture?.data?.url || null,
    })
  )

  return pages
}
