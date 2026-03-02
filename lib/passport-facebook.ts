import { Strategy as FacebookStrategy } from "passport-facebook"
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

export function exchangeFacebookCode(
  code: string,
  redirectUri: string
): Promise<FacebookAuthResult> {
  return new Promise((resolve, reject) => {
    const clientID = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
    const clientSecret = process.env.FACEBOOK_APP_SECRET

    if (!clientID || !clientSecret) {
      return reject(new Error("Facebook app credentials not configured"))
    }

    const strategy = new FacebookStrategy(
      {
        clientID,
        clientSecret,
        callbackURL: redirectUri,
        profileFields: ["id", "displayName", "photos", "email"],
        enableProof: true,
      },
      (accessToken, refreshToken, profile, done) => {
        done(null, { accessToken, refreshToken, profile })
      }
    )

    const oauth2 = (strategy as any)._oauth2

    oauth2.getOAuthAccessToken(
      code,
      { grant_type: "authorization_code", redirect_uri: redirectUri },
      (err: Error | null, accessToken: string, refreshToken: string) => {
        if (err) return reject(new Error(err.message || "Token exchange failed"))

        strategy.userProfile(accessToken, (profileErr: unknown, profile: any) => {
          if (profileErr) return reject(profileErr)

          const email: string | null =
            (profile.emails && profile.emails[0]?.value) || null
          const avatarUrl: string | null =
            (profile.photos && profile.photos[0]?.value) || null

          resolve({
            accessToken,
            refreshToken: refreshToken || null,
            profile: {
              id: profile.id as string,
              displayName: profile.displayName as string,
              email,
              avatarUrl,
            },
          })
        })
      }
    )
  })
}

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
