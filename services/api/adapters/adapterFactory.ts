import { Platform } from "@/types/social"
import { ISocialPlatformAdapter } from "./iSocialPlatformAdapter"
import { FacebookAdapter } from "./facebookAdapter"
import { InstagramAdapter } from "./InstagramAdapter"
import { TikTokAdapter } from "./tikTokAdapter"
import { YouTubeAdapter } from "./youTubeAdapter"

export class AdapterFactory {
  static getAdapter(platform: Platform, accessToken: string, accountId: string, pageId?: string): ISocialPlatformAdapter {
    switch (platform) {
      case "facebook":
        return new FacebookAdapter(accessToken, accountId, pageId)
      case "instagram":
        return new InstagramAdapter(accessToken, accountId)
      case "tiktok":
        return new TikTokAdapter(accessToken)
      case "youtube":
        return new YouTubeAdapter(accessToken, accountId)
      default:
        throw new Error(`Unsupported platform: ${platform}`)
    }
  }
}
