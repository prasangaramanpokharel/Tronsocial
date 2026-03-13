"use client"

import { useState, useEffect, useCallback } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Platform } from "@/types/social"
import { AlertCircle, ExternalLink, ShieldCheck } from "lucide-react"
import { PlatformIcon } from "@/components/icons/platform-icons"

interface ConnectAccountModalProps {
  isOpen: boolean
  onClose: () => void
  platform?: Platform
}

const platformConfig: Record<
  Platform,
  {
    name: string
    description: string
    permissions: string[]
    comingSoon: boolean
    gradientFrom: string
    gradientTo: string
  }
> = {
  facebook: {
    name: "Facebook",
    description: "Connect your Facebook Pages to manage posts, view insights, and reply to comments.",
    permissions: ["Manage page posts", "View page analytics", "Read page comments", "Read Messenger conversations"],
    comingSoon: false,
    gradientFrom: "from-blue-500",
    gradientTo: "to-blue-600",
  },
  instagram: {
    name: "Instagram",
    description: "Connect Instagram Business accounts to schedule content and track performance.",
    permissions: ["Publish content", "View insights", "Manage comments"],
    comingSoon: false,
    gradientFrom: "from-pink-500",
    gradientTo: "to-purple-600",
  },
  tiktok: {
    name: "TikTok",
    description: "Connect your TikTok account to schedule videos and view analytics.",
    permissions: ["Upload videos", "View analytics", "Manage account"],
    comingSoon: false,
    gradientFrom: "from-gray-800",
    gradientTo: "to-black",
  },
  youtube: {
    name: "YouTube",
    description: "Connect your YouTube channel to upload videos and track channel performance.",
    permissions: ["Upload videos", "View analytics", "Manage channel"],
    comingSoon: false,
    gradientFrom: "from-red-500",
    gradientTo: "to-red-700",
  },
}

const platforms: Platform[] = ["facebook", "instagram", "youtube", "tiktok"]

export function ConnectAccountModal({
  isOpen,
  onClose,
  platform: initialPlatform,
}: ConnectAccountModalProps) {
  const [selectedPlatform, setSelectedPlatform] = useState<Platform>(
    initialPlatform ?? "facebook"
  )
  const [configError, setConfigError] = useState<string | null>(null)
  const config = platformConfig[selectedPlatform]

  useEffect(() => {
    if (isOpen && initialPlatform) {
      setSelectedPlatform(initialPlatform)
    }
    if (isOpen) setConfigError(null)
  }, [isOpen, initialPlatform])

  const handlePlatformSelect = useCallback((p: Platform) => {
    setSelectedPlatform(p)
    setConfigError(null)
  }, [])

  const handleOAuthFlow = () => {
    setConfigError(null)
    const appUrl = process.env.NEXT_PUBLIC_APP_URL
    if (!appUrl) {
      setConfigError("App URL is not configured. Please contact support.")
      return
    }
    let oauthUrl = ""

    if (selectedPlatform === "facebook") {
      const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
      if (!appId) {
        setConfigError("Facebook integration is not configured. Please contact support.")
        return
      }
      const redirectUri = `${appUrl}/api/v1/auth/callback/facebook`
      const scope =
        "pages_show_list,pages_read_engagement,pages_manage_metadata,pages_read_user_content,pages_manage_posts,pages_manage_engagement,read_insights,pages_messaging,business_management"
      const state = crypto.randomUUID()
      sessionStorage.setItem("fb_oauth_state", state)
      oauthUrl = `https://www.facebook.com/v18.0/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}&response_type=code&state=${state}`
    } else if (selectedPlatform === "instagram") {
      const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
      if (!appId) {
        setConfigError("Instagram integration is not configured. Please contact support.")
        return
      }
      const redirectUri = `${appUrl}/api/v1/auth/callback/instagram`
      const scope =
        "pages_show_list,pages_read_engagement,pages_read_user_content,pages_manage_metadata,instagram_basic,instagram_content_publish,instagram_manage_comments,instagram_manage_insights,instagram_manage_messages,business_management"
      const state = crypto.randomUUID()
      sessionStorage.setItem("ig_oauth_state", state)
      oauthUrl = `https://www.facebook.com/v18.0/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}&response_type=code&state=${state}`
    } else if (selectedPlatform === "tiktok") {
      const clientKey = process.env.NEXT_PUBLIC_TIKTOK_CLIENT_KEY
      if (!clientKey) {
        setConfigError("TikTok integration is not configured. Please contact support.")
        return
      }
      const redirectUri = `${appUrl}/api/v1/auth/callback/tiktok`
      const scope = "user.info.basic,user.info.stats,video.list,video.publish,video.upload"
      const state = crypto.randomUUID()
      sessionStorage.setItem("tiktok_oauth_state", state)
      oauthUrl = `https://www.tiktok.com/v2/auth/authorize/?client_key=${clientKey}&response_type=code&scope=${encodeURIComponent(scope)}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`
    } else if (selectedPlatform === "youtube") {
      const clientId = process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID
      if (!clientId) {
        setConfigError("YouTube integration is not configured. Please contact support.")
        return
      }
      const redirectUri = `${appUrl}/api/v1/auth/callback/youtube`
      const scope = [
        "https://www.googleapis.com/auth/youtube",
        "https://www.googleapis.com/auth/youtube.upload",
        "https://www.googleapis.com/auth/youtube.readonly",
        "https://www.googleapis.com/auth/yt-analytics.readonly",
      ].join(" ")
      const state = crypto.randomUUID()
      sessionStorage.setItem("yt_oauth_state", state)
      oauthUrl =
        `https://accounts.google.com/o/oauth2/v2/auth` +
        `?client_id=${encodeURIComponent(clientId)}` +
        `&redirect_uri=${encodeURIComponent(redirectUri)}` +
        `&response_type=code` +
        `&scope=${encodeURIComponent(scope)}` +
        `&access_type=offline` +
        `&prompt=consent` +
        `&state=${state}`
    } else {
      setConfigError("Unknown platform selected.")
      return
    }

    if (oauthUrl) window.location.href = oauthUrl
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[460px] p-0 overflow-hidden">
        <div className={`bg-gradient-to-br ${config.gradientFrom} ${config.gradientTo} p-6`}>
          <div className="flex items-center gap-3 mb-3">
            <div className="h-12 w-12 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <PlatformIcon platform={selectedPlatform} size={28} />
            </div>
            <div>
              <DialogTitle className="text-white text-lg font-bold">
                Connect {config.name}
              </DialogTitle>
              <DialogDescription className="text-white/70 text-sm">
                {config.comingSoon ? "Coming soon" : "OAuth 2.0 secure connection"}
              </DialogDescription>
            </div>
          </div>
          <p className="text-white/80 text-sm">{config.description}</p>
        </div>

        <div className="p-5 space-y-4">
          {!initialPlatform && (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                Choose Platform
              </p>
              <div className="grid grid-cols-4 gap-2">
                {platforms.map((p) => (
                  <button
                    key={p}
                    onClick={() => handlePlatformSelect(p)}
                    className={`relative flex flex-col items-center gap-1.5 rounded-xl border-2 p-3 transition-all ${
                      selectedPlatform === p
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-muted-foreground/30 hover:bg-accent/30"
                    }`}
                  >
                    <PlatformIcon platform={p} size={24} />
                    <span className="text-[10px] font-medium capitalize">{p}</span>
                    {platformConfig[p].comingSoon && (
                      <span className="absolute -top-1.5 -right-1.5 bg-amber-400 text-amber-900 text-[8px] font-bold px-1 rounded-full">
                        Soon
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
              Permissions Required
            </p>
            <div className="space-y-1.5">
              {config.permissions.map((perm) => (
                <div key={perm} className="flex items-center gap-2 text-sm">
                  <ShieldCheck className="h-3.5 w-3.5 text-green-500 shrink-0" />
                  <span className="text-muted-foreground">{perm}</span>
                </div>
              ))}
            </div>
          </div>

          <Button
            className="w-full gap-2"
            onClick={handleOAuthFlow}
            disabled={config.comingSoon}
            size="lg"
          >
            {config.comingSoon ? (
              `${config.name} — Coming Soon`
            ) : (
              <>
                <ExternalLink className="h-4 w-4" />
                Continue with {config.name}
              </>
            )}
          </Button>

          {configError && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{configError}</span>
            </div>
          )}

          {(selectedPlatform === "facebook" || selectedPlatform === "instagram") && (
            <div className="flex items-start gap-2 text-xs bg-amber-500/10 border border-amber-500/25 rounded-lg p-3">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
              <div className="space-y-1 text-amber-800 dark:text-amber-300">
                <p className="font-semibold">Developer setup required</p>
                <p>
                  In your{" "}
                  <a
                    href="https://developers.facebook.com/apps"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2 hover:no-underline"
                  >
                    Facebook App Dashboard
                  </a>
                  , go to <strong>Facebook Login &gt; Settings</strong> and add the following to{" "}
                  <strong>Valid OAuth Redirect URIs</strong>:
                </p>
                <code className="block bg-amber-500/10 rounded px-2 py-1 font-mono text-[11px] break-all select-all">
                  {process.env.NEXT_PUBLIC_APP_URL ?? ""}/api/v1/auth/callback/{selectedPlatform}
                </code>
              </div>
            </div>
          )}

          {selectedPlatform === "tiktok" && (
            <div className="flex items-start gap-2 text-xs bg-amber-500/10 border border-amber-500/25 rounded-lg p-3">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-amber-600" />
              <div className="space-y-1 text-amber-800 dark:text-amber-300">
                <p className="font-semibold">Developer setup required</p>
                <p>
                  In your{" "}
                  <a
                    href="https://developers.tiktok.com/apps"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-2 hover:no-underline"
                  >
                    TikTok Developer Portal
                  </a>
                  , under <strong>Login Kit &gt; Redirect URI (Web)</strong>, add:
                </p>
                <code className="block bg-amber-500/10 rounded px-2 py-1 font-mono text-[11px] break-all select-all">
                  {process.env.NEXT_PUBLIC_APP_URL ?? ""}/api/v1/auth/callback/tiktok
                </code>
              </div>
            </div>
          )}

          <div className="flex items-start gap-2 text-xs text-muted-foreground bg-muted/50 rounded-lg p-3">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-muted-foreground" />
            <p>
              Your credentials are never stored. We only receive an access token to act on your behalf. You can revoke access anytime from your {config.name} settings.
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
