/**
 * Centralized environment configuration
 * All external API credentials and configuration are defined here
 */

// Validate required environment variables
function validateEnv(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

// Facebook & Instagram Configuration
export const config = {
  // Facebook OAuth
  facebook: {
    appId: process.env.NEXT_PUBLIC_FACEBOOK_APP_ID || "",
    appSecret: process.env.FACEBOOK_APP_SECRET || "",
    clientSecret: process.env.FACEBOOK_CLIENT_SECRET || "",
  },

  // Instagram OAuth (Instagram can use Facebook credentials)
  instagram: {
    appId: process.env.NEXT_PUBLIC_INSTAGRAM_APP_ID || process.env.NEXT_PUBLIC_FACEBOOK_APP_ID || "",
    appSecret: process.env.INSTAGRAM_APP_SECRET || process.env.FACEBOOK_APP_SECRET || "",
  },

  // YouTube OAuth
  youtube: {
    clientId: process.env.YOUTUBE_CLIENT_ID || process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID || "",
    clientSecret: process.env.YOUTUBE_CLIENT_SECRET || "",
  },

  // TikTok OAuth
  tiktok: {
    clientKey: process.env.NEXT_PUBLIC_TIKTOK_CLIENT_KEY || "",
    clientSecret: process.env.TIKTOK_CLIENT_SECRET || "",
  },

  // Application Configuration
  app: {
    url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    nodeEnv: process.env.NODE_ENV || "development",
    isProduction: process.env.NODE_ENV === "production",
  },

  // Cron & Security
  cron: {
    secret: process.env.CRON_SECRET || "",
  },

  // QStash (for cron jobs)
  qstash: {
    signingKey: process.env.QSTASH_CURRENT_SIGNING_KEY,
  },

  // Graph API
  graphApi: {
    version: process.env.GRAPH_API_VERSION || "v25.0",
    baseUrl: `https://graph.facebook.com/${process.env.GRAPH_API_VERSION || "v25.0"}`,
  },
}

// Helper to construct OAuth callback URLs
export function getCallbackUrl(platform: string, login?: boolean): string {
  const path = login ? `/api/v1/auth/callback/${platform}/login` : `/api/v1/auth/callback/${platform}`
  return `${config.app.url}${path}`
}

// Helper to check if config is valid for a platform
export function isPlatformConfigured(platform: "facebook" | "instagram" | "youtube" | "tiktok"): boolean {
  switch (platform) {
    case "facebook":
      return !!(config.facebook.appId && config.facebook.appSecret)
    case "instagram":
      return !!(config.instagram.appId && config.instagram.appSecret)
    case "youtube":
      return !!(config.youtube.clientId && config.youtube.clientSecret)
    case "tiktok":
      return !!(config.tiktok.clientKey && config.tiktok.clientSecret)
    default:
      return false
  }
}
