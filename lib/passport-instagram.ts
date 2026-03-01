/**
 * passport-instagram strategy helper
 *
 * Wraps InstagramStrategy so it can be called directly inside Next.js App
 * Router route handlers without Express or a session store.
 *
 * NOTE: passport-instagram uses Instagram's legacy Basic Display API
 * (client_id / client_secret via api.instagram.com). For Instagram
 * Business accounts (Graph API via Facebook), we still use the Facebook
 * OAuth flow — see passport-facebook.ts + the instagram callback route.
 *
 * This helper is used for personal Instagram accounts via Basic Display API.
 *
 * Exported:
 *   exchangeInstagramCode(code, redirectUri)
 *     → { accessToken, profile }
 */

import { Strategy as InstagramStrategy } from "passport-instagram"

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

/**
 * Exchange an OAuth authorization code for tokens + profile using
 * passport-instagram's built-in OAuth2 machinery.
 */
export function exchangeInstagramCode(
  code: string,
  redirectUri: string
): Promise<InstagramAuthResult> {
  return new Promise((resolve, reject) => {
    const clientID = process.env.NEXT_PUBLIC_INSTAGRAM_APP_ID || process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
    const clientSecret = process.env.INSTAGRAM_APP_SECRET || process.env.FACEBOOK_APP_SECRET

    if (!clientID || !clientSecret) {
      return reject(new Error("Instagram app credentials not configured"))
    }

    const strategy = new InstagramStrategy(
      {
        clientID,
        clientSecret,
        callbackURL: redirectUri,
      },
      (accessToken, _refreshToken, profile, done) => {
        done(null, { accessToken, profile })
      }
    )

    // Directly use the OAuth2 client embedded in the strategy to exchange the code
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const oauth2 = (strategy as any)._oauth2

    oauth2.getOAuthAccessToken(
      code,
      { grant_type: "authorization_code", redirect_uri: redirectUri },
      (err: Error | null, accessToken: string) => {
        if (err) return reject(new Error(err.message || "Token exchange failed"))

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const strategyAny = strategy as any
        strategyAny.userProfile(accessToken, (profileErr: unknown, profile: any) => {
          if (profileErr) return reject(profileErr)

          const avatarUrl: string | null =
            (profile.photos && profile.photos[0]?.value) || null

          resolve({
            accessToken,
            profile: {
              id: profile.id as string,
              username: (profile.username || profile.id) as string,
              displayName: (profile.displayName || profile.username || profile.id) as string,
              avatarUrl,
            },
          })
        })
      }
    )
  })
}
