import { Platform } from "@/types/social"
import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"
import { FacebookAdapter } from "./FacebookAdapter"
import { InstagramAdapter } from "./InstagramAdapter"
import { TikTokAdapter } from "./TikTokAdapter"
import { YouTubeAdapter } from "./YouTubeAdapter"

/**
 * Factory for creating platform-specific adapters
 * Implements dependency injection pattern
 *
 * NOTE: Adapters are intentionally NOT cached. Publishing routes are stateless
 * (serverless functions) and cached adapters would hold stale access tokens
 * across requests, causing auth failures after token refreshes.
 */
export class AdapterFactory {
  /**
   * Create a fresh adapter for a specific platform and account.
   */
  static getAdapter(platform: Platform, accessToken: string, accountId: string, pageId?: string): ISocialPlatformAdapter {
    return this.createAdapter(platform, accessToken, accountId, pageId)
  }

  /**
   * Create a new adapter instance
   */
  private static createAdapter(platform: Platform, accessToken: string, accountId: string, pageId?: string): ISocialPlatformAdapter {
    switch (platform) {
      case "facebook":
        return new FacebookAdapter(accessToken, accountId, pageId)
      case "instagram":
        return new InstagramAdapter(accessToken, accountId)
      case "tiktok":
        return new TikTokAdapter(accessToken)
      case "youtube":
        return new YouTubeAdapter(accessToken)
      default:
        throw new Error(`Unsupported platform: ${platform}`)
    }
  }}