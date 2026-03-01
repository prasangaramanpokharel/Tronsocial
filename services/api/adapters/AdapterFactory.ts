import { Platform } from "@/types/social"
import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"
import { FacebookAdapter } from "./FacebookAdapter"
import { InstagramAdapter } from "./InstagramAdapter"
import { TikTokAdapter } from "./TikTokAdapter"
import { YouTubeAdapter } from "./YouTubeAdapter"

/**
 * Factory for creating platform-specific adapters
 * Implements dependency injection pattern
 */
export class AdapterFactory {
  private static adapters: Map<string, ISocialPlatformAdapter> = new Map()

  /**
   * Get or create adapter for a specific platform and account
   */
  static getAdapter(platform: Platform, accessToken: string, accountId: string, pageId?: string): ISocialPlatformAdapter {
    const key = `${platform}_${accountId}`
    
    if (!this.adapters.has(key)) {
      const adapter = this.createAdapter(platform, accessToken, accountId, pageId)
      this.adapters.set(key, adapter)
    }

    return this.adapters.get(key)!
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
  }

  /**
   * Clear cached adapters (useful for testing or logout)
   */
  static clearAdapters(): void {
    this.adapters.clear()
  }

  /**
   * Remove specific adapter from cache
   */
  static removeAdapter(platform: Platform, accountId: string): void {
    const key = `${platform}_${accountId}`
    this.adapters.delete(key)
  }
}
