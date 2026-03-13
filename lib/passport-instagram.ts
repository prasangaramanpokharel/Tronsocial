export interface InstagramProfile {
  id: string
  username: string
  displayName: string
  avatarUrl: string | null
}

export interface InstagramAuthResult {
  accessToken: string
  profile: InstagramProfile
}

export async function exchangeInstagramCode(
  code: string,
  redirectUri: string
): Promise<InstagramAuthResult> {
  const clientId = process.env.NEXT_PUBLIC_INSTAGRAM_APP_ID || process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
  const clientSecret = process.env.INSTAGRAM_APP_SECRET || process.env.FACEBOOK_APP_SECRET

  if (!clientId || !clientSecret) {
    throw new Error("Instagram app credentials not configured")
  }

  const formData = new URLSearchParams()
  formData.set("client_id", clientId)
  formData.set("client_secret", clientSecret)
  formData.set("grant_type", "authorization_code")
  formData.set("redirect_uri", redirectUri)
  formData.set("code", code)

  const tokenRes = await fetch("https://api.instagram.com/oauth/access_token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: formData.toString(),
  })
  if (!tokenRes.ok) throw new Error(`Instagram token exchange failed (${tokenRes.status})`)
  const tokenData = await tokenRes.json()

  if (tokenData.error_type || !tokenData.access_token) {
    throw new Error(tokenData.error_message || "Failed to exchange Instagram code for token")
  }

  const accessToken: string = tokenData.access_token
  const userId: string = tokenData.user_id?.toString() || ""

  const profileUrl = new URL(`https://graph.instagram.com/${userId}`)
  profileUrl.searchParams.set("fields", "id,username")
  profileUrl.searchParams.set("access_token", accessToken)

  const profileRes = await fetch(profileUrl.toString())
  if (!profileRes.ok) throw new Error(`Failed to fetch Instagram profile (${profileRes.status})`)
  const profileData = await profileRes.json()

  if (profileData.error) {
    throw new Error(profileData.error.message || "Failed to fetch Instagram profile")
  }

  return {
    accessToken,
    profile: {
      id: profileData.id as string,
      username: (profileData.username as string) || userId,
      displayName: (profileData.username as string) || userId,
      avatarUrl: null,
    },
  }
}
