"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Platform } from "@/types/social"
import { AlertCircle } from "lucide-react"

interface ConnectAccountModalProps {
  isOpen: boolean
  onClose: () => void
  platform?: Platform
}

const platformConfig = {
  facebook: {
    name: "Facebook",
    color: "bg-blue-500",
    icon: "FB",
    description: "Connect your Facebook Pages to manage posts and analytics",
    comingSoon: false,
  },
  instagram: {
    name: "Instagram",
    color: "bg-pink-500",
    icon: "IG",
    description: "Connect Instagram Business accounts (requires Facebook Page)",
    comingSoon: false,
  },
  tiktok: {
    name: "TikTok",
    color: "bg-black dark:bg-white",
    icon: "TT",
    description: "Connect your TikTok account to schedule videos and view analytics",
    comingSoon: true,
  },
  youtube: {
    name: "YouTube",
    color: "bg-red-600",
    icon: "YT",
    description: "Connect your YouTube channel to schedule video uploads",
    comingSoon: false,
  },
}

export function ConnectAccountModal({ isOpen, onClose, platform: initialPlatform }: ConnectAccountModalProps) {
  const [selectedPlatform, setSelectedPlatform] = useState<Platform>(initialPlatform || "facebook")
  const config = platformConfig[selectedPlatform]

  // Sync selectedPlatform when the modal opens with a different platform
  useEffect(() => {
    if (isOpen && initialPlatform) {
      setSelectedPlatform(initialPlatform)
    }
  }, [isOpen, initialPlatform])

  const handlePlatformChange = (platform: Platform) => {
    setSelectedPlatform(platform)
  }

  const handleOAuthFlow = () => {
    let oauthUrl = ""

    if (selectedPlatform === "facebook") {
      const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
      if (!appId) {
        alert("Facebook App is not configured. Please contact support.")
        return
      }
      const redirectUri = `${window.location.origin}/api/v1/auth/callback/facebook`
      const scope = "pages_show_list,pages_read_engagement,pages_manage_posts,pages_manage_metadata,pages_read_user_content"
      oauthUrl = `https://www.facebook.com/v18.0/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${scope}&response_type=code`
    } else if (selectedPlatform === "instagram") {
      const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
      if (!appId) {
        alert("Instagram integration is not configured. Please contact support.")
        return
      }
      const redirectUri = `${window.location.origin}/api/v1/auth/callback/instagram`
      // Instagram Business accounts are connected via Facebook OAuth with Instagram scopes
      const scope = "pages_show_list,pages_read_engagement,instagram_basic,instagram_content_publish,instagram_manage_comments,instagram_manage_insights,business_management"
      oauthUrl = `https://www.facebook.com/v18.0/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}&response_type=code`
    } else if (selectedPlatform === "tiktok") {
      const clientKey = process.env.NEXT_PUBLIC_TIKTOK_CLIENT_KEY
      if (!clientKey) {
        alert("TikTok integration is not configured. Please contact support.")
        return
      }
      const redirectUri = `${window.location.origin}/api/v1/auth/callback/tiktok`
      const scope = "user.info.basic,video.list,video.publish"
      oauthUrl = `https://www.tiktok.com/v2/auth/authorize/?client_key=${clientKey}&response_type=code&scope=${encodeURIComponent(scope)}&redirect_uri=${encodeURIComponent(redirectUri)}`
    } else if (selectedPlatform === "youtube") {
      const clientId = process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID
      if (!clientId) {
        alert("YouTube integration is not configured. Please contact support.")
        return
      }
      const redirectUri = `${window.location.origin}/api/v1/auth/callback/youtube`
      const scope = [
        "https://www.googleapis.com/auth/youtube",
        "https://www.googleapis.com/auth/youtube.upload",
        "https://www.googleapis.com/auth/youtube.readonly",
      ].join(" ")
      oauthUrl =
        `https://accounts.google.com/o/oauth2/v2/auth` +
        `?client_id=${encodeURIComponent(clientId)}` +
        `&redirect_uri=${encodeURIComponent(redirectUri)}` +
        `&response_type=code` +
        `&scope=${encodeURIComponent(scope)}` +
        `&access_type=offline` +
        `&prompt=consent`
    }

    if (oauthUrl) window.location.href = oauthUrl
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          {!initialPlatform && (
            <div className="space-y-2 mb-4">
              <Label>Select Platform</Label>
              <Select value={selectedPlatform} onValueChange={(value) => handlePlatformChange(value as Platform)}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a platform" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="facebook">
                    Facebook {platformConfig.facebook.comingSoon && "(Coming Soon)"}
                  </SelectItem>
                  <SelectItem value="instagram">
                    Instagram {platformConfig.instagram.comingSoon && "(Coming Soon)"}
                  </SelectItem>
                  <SelectItem value="tiktok">
                    TikTok {platformConfig.tiktok.comingSoon && "(Coming Soon)"}
                  </SelectItem>
                  <SelectItem value="youtube">
                    YouTube {platformConfig.youtube.comingSoon && "(Coming Soon)"}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
          
          <div className="flex items-center gap-3 mb-2">
            <div className={`h-12 w-12 rounded-xl ${config.color} flex items-center justify-center`}>
              <span className="text-white text-lg font-bold">
                {config.icon}
              </span>
            </div>
            <div>
              <DialogTitle>Connect {config.name}</DialogTitle>
              <DialogDescription className="mt-1">
                {config.description}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* OAuth Connection Button */}
          <Button 
            className={`w-full h-12 text-base ${config.color} hover:opacity-90`}
            onClick={handleOAuthFlow}
            size="lg"
            disabled={config.comingSoon}
          >
            {config.comingSoon ? (
              `${config.name} - Coming Soon`
            ) : (
              <>
                <svg className="mr-2 h-5 w-5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm0 22C6.477 22 2 17.523 2 12S6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/>
                  <path d="M12 7v5l4 2-4-2V7z"/>
                </svg>
                Connect with {config.name}
              </>
            )}
          </Button>
          
          <p className="text-xs text-center text-muted-foreground">
            {config.comingSoon ? (
              `${config.name} integration is currently in development`
            ) : (
              `You'll be redirected to ${config.name} to authorize Vibe Social`
            )}
          </p>

          {/* Security & Privacy Notice */}
          <div className="flex items-start gap-2 text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium mb-1">Secure OAuth Connection</p>
              <p className="text-xs">
                Your credentials are never stored on our servers. We only receive an access token 
                that allows us to post on your behalf. You can revoke access at any time from your {config.name} settings.
              </p>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
