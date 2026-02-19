import { Platform } from "@/types/social"
import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"
import { FacebookAdapter } from "./FacebookAdapter"
import { InstagramAdapter } from "./InstagramAdapter"
import { TikTokAdapter } from "./TikTokAdapter"

/**
 * Factory for creating platform-specific adapters
 * Implements dependency injection pattern
 */
export class AdapterFactory {
  private static adapters: Map<string, ISocialPlatformAdapter> = new Map()

  /**
   * Get or create adapter for a specific platform and account
   */
  static getAdapter(platform: Platform, accessToken: string): ISocialPlatformAdapter {
    const key = `${platform}_${accessToken.substring(0, 10)}`
    
    if (!this.adapters.has(key)) {
      const adapter = this.createAdapter(platform, accessToken)
      this.adapters.set(key, adapter)
    }

    return this.adapters.get(key)!
  }

  /**
   * Create a new adapter instance
   */
  private static createAdapter(platform: Platform, accessToken: string): ISocialPlatformAdapter {
    switch (platform) {
      case "facebook":
        return new FacebookAdapter(accessToken)
      case "instagram":
        return new InstagramAdapter(accessToken)
      case "tiktok":
        return new TikTokAdapter(accessToken)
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
  static removeAdapter(platform: Platform, accessToken: string): void {
    const key = `${platform}_${accessToken.substring(0, 10)}`
    this.adapters.delete(key)
  }
}
