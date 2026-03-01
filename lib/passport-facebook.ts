/**
 * passport-facebook strategy helper
 *
 * Wraps FacebookStrategy so it can be called directly inside Next.js App
 * Router route handlers without Express or a session store.
 *
 * Two functions are exported:
 *
 *   exchangeFacebookCode(code, redirectUri)
 *     → trades the OAuth code for { accessToken, refreshToken, profile }
 *
 *   getFacebookPages(accessToken)
 *     → fetches the user's Facebook Pages via Graph API
 */

import { Strategy as FacebookStrategy } from "passport-facebook"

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
 * Exchange an OAuth authorization code for tokens + profile using
 * passport-facebook's built-in OAuth2 machinery.
 */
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

    // Directly use the OAuth2 client embedded in the strategy to exchange the code
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const oauth2 = (strategy as any)._oauth2

    oauth2.getOAuthAccessToken(
      code,
      { grant_type: "authorization_code", redirect_uri: redirectUri },
      (err: Error | null, accessToken: string, refreshToken: string) => {
        if (err) return reject(new Error(err.message || "Token exchange failed"))

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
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

/**
 * Fetch Facebook Pages owned by the authenticated user.
 */
export async function getFacebookPages(accessToken: string): Promise<FacebookPage[]> {
  const res = await fetch(
    `https://graph.facebook.com/v18.0/me/accounts?fields=id,name,access_token,followers_count,picture.type(large)&access_token=${accessToken}`
  )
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
