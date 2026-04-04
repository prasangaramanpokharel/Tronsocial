/**
 * OAuth provider endpoints - centralized configuration
 * Eliminates 29+ duplicate endpoint URLs across route handlers
 */

export const OAUTH_ENDPOINTS = {
  google: {
    tokenUrl: "https://oauth2.googleapis.com/token",
    userInfoUrl: "https://www.googleapis.com/oauth2/v3/userinfo",
    scopes: [
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/userinfo.email",
      "https://www.googleapis.com/auth/userinfo.profile",
    ],
  },
  tiktok: {
    tokenUrl: "https://open.tiktokapis.com/v2/oauth/token/",
    userInfoUrl: "https://open.tiktokapis.com/v1/user/info/",
    scopes: [
      "user.info.basic",
      "video.list",
      "video.publish",
    ],
  },
} as const

// Type-safe access pattern
export function getOAuthEndpoint(provider: "google" | "tiktok"): typeof OAUTH_ENDPOINTS[typeof provider] {
  return OAUTH_ENDPOINTS[provider]
}
