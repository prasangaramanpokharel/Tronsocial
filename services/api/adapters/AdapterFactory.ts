import { Platform } from "@/types/social"
import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"
import { FacebookAdapter } from "./FacebookAdapter"
import { InstagramAdapter } from "./InstagramAdapter"
import { TikTokAdapter } from "./TikTokAdapter"
import { WhatsAppAdapter } from "./WhatsAppAdapter"

export class AdapterFactory {
  static getAdapter(platform: Platform, accessToken: string, accountId: string, pageId?: string): ISocialPlatformAdapter {
    switch (platform) {
      case "facebook":
        return new FacebookAdapter(accessToken, accountId, pageId)
      case "instagram":
        return new InstagramAdapter(accessToken, accountId, pageId)
      case "tiktok":
        return new TikTokAdapter(accessToken, accountId)
      case "whatsapp":
        return new WhatsAppAdapter(accessToken, accountId)
      default:
        throw new Error(`Unsupported platform: ${platform}`)
    }
  }
}
