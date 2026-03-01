"use client"

import { useState, useEffect } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Platform } from "@/types/social"
import { AlertCircle, ExternalLink, QrCode, Smartphone } from "lucide-react"
import { PlatformIcon } from "@/components/icons/platform-icons"

interface ConnectAccountModalProps {
  isOpen: boolean
  onClose: () => void
  platform?: Platform
}

const platformConfig: Record<
  Platform,
  { name: string; icon: string; description: string; comingSoon: boolean }
> = {
  facebook: {
    name: "Facebook",
    icon: "FB",
    description: "Connect your Facebook Pages to manage posts and analytics",
    comingSoon: false,
  },
  instagram: {
    name: "Instagram",
    icon: "IG",
    description: "Connect Instagram Business accounts linked to your Facebook Pages",
    comingSoon: false,
  },
  tiktok: {
    name: "TikTok",
    icon: "TT",
    description: "Connect your TikTok account to schedule videos and view analytics",
    comingSoon: false,
  },
  whatsapp: {
    name: "WhatsApp",
    icon: "WA",
    description: "Connect your WhatsApp Business account to send messages and campaigns",
    comingSoon: false,
  },
  youtube: {
    name: "YouTube",
    icon: "YT",
    description: "Connect your YouTube channel to schedule video uploads and view analytics",
    comingSoon: false,
  },
}

const WHATSAPP_PROVIDERS = [
  {
    id: "twilio",
    name: "Twilio",
    description: "Enterprise-grade messaging via Twilio WhatsApp Business API",
  },
  {
    id: "360dialog",
    name: "360dialog",
    description: "Official WhatsApp Business Solution Provider",
  },
  {
    id: "messagebird",
    name: "MessageBird",
    description: "Omnichannel messaging platform with WhatsApp support",
  },
]

export function ConnectAccountModal({ isOpen, onClose, platform: initialPlatform }: ConnectAccountModalProps) {
  const [selectedPlatform, setSelectedPlatform] = useState<Platform>(initialPlatform || "facebook")
  const [configError, setConfigError] = useState<string | null>(null)
  const [waStep, setWaStep] = useState<"provider" | "qr">("provider")
  const [waProvider, setWaProvider] = useState<string>("")
  const config = platformConfig[selectedPlatform]

  // Sync selectedPlatform when the modal opens with a specific platform
  useEffect(() => {
    if (isOpen && initialPlatform) {
      setSelectedPlatform(initialPlatform)
      setConfigError(null)
      setWaStep("provider")
      setWaProvider("")
    }
  }, [isOpen, initialPlatform])

  const handlePlatformChange = (v: string) => {
    setSelectedPlatform(v as Platform)
    setConfigError(null)
    setWaStep("provider")
    setWaProvider("")
  }

  const handleOAuthFlow = () => {
    setConfigError(null)

    if (selectedPlatform === "facebook" || selectedPlatform === "instagram") {
      const redirectUri =
        selectedPlatform === "facebook"
          ? `${window.location.origin}/api/v1/auth/callback/facebook`
          : `${window.location.origin}/api/v1/auth/callback/instagram`
      const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID
      if (!appId) {
        setConfigError(
          "NEXT_PUBLIC_FACEBOOK_APP_ID is not set in .env. Add your Facebook App ID to enable OAuth."
        )
        return
      }
      const scope =
        selectedPlatform === "facebook"
          ? "pages_show_list,pages_read_engagement,pages_manage_posts,pages_manage_metadata,pages_read_user_content"
          : "pages_show_list,instagram_basic,instagram_content_publish,instagram_manage_comments,instagram_manage_insights"
      const oauthUrl = `https://www.facebook.com/v18.0/dialog/oauth?client_id=${appId}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(scope)}&response_type=code`
      window.location.href = oauthUrl
    } else if (selectedPlatform === "tiktok") {
      const redirectUri = `${window.location.origin}/api/v1/auth/callback/${selectedPlatform}`
      const clientKey = process.env.NEXT_PUBLIC_TIKTOK_CLIENT_KEY
      if (!clientKey) {
        setConfigError(
          "NEXT_PUBLIC_TIKTOK_CLIENT_KEY is not set in .env. Add your TikTok Client Key to enable OAuth."
        )
        return
      }
      const scope = "user.info.basic,user.info.profile,user.info.stats,video.list,video.upload,video.publish"
      const oauthUrl = `https://www.tiktok.com/v2/auth/authorize/?client_key=${clientKey}&response_type=code&scope=${encodeURIComponent(scope)}&redirect_uri=${encodeURIComponent(redirectUri)}`
      window.location.href = oauthUrl
    } else if (selectedPlatform === "youtube") {
      const redirectUri = `${window.location.origin}/api/auth/callback/youtube`
      const clientId = process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID
      if (!clientId) {
        setConfigError(
          "NEXT_PUBLIC_YOUTUBE_CLIENT_ID is not set in .env. Add your Google OAuth Client ID to enable YouTube."
        )
        return
      }
      const scope = [
        "https://www.googleapis.com/auth/youtube",
        "https://www.googleapis.com/auth/youtube.upload",
        "https://www.googleapis.com/auth/youtube.readonly",
      ].join(" ")
      const oauthUrl =
        `https://accounts.google.com/o/oauth2/v2/auth` +
        `?client_id=${encodeURIComponent(clientId)}` +
        `&redirect_uri=${encodeURIComponent(redirectUri)}` +
        `&response_type=code` +
        `&scope=${encodeURIComponent(scope)}` +
        `&access_type=offline` +
        `&prompt=consent`
      window.location.href = oauthUrl
    }
  }

  const renderInstagramContent = () => (
    <div className="space-y-4 py-2">
      {configError && (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium mb-1">Configuration required</p>
            <p className="text-xs opacity-90">{configError}</p>
          </div>
        </div>
      )}

      <Button className="w-full h-11 text-base" onClick={handleOAuthFlow}>
        <ExternalLink className="mr-2 h-4 w-4" />
        Connect with Instagram
      </Button>

      <p className="text-xs text-center text-muted-foreground">
        You&apos;ll be redirected to Facebook to authorize Instagram access
      </p>

      <div className="flex items-start gap-2 text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
        <div>
          <p className="font-medium mb-1 text-foreground">Instagram Business required</p>
          <p className="text-xs">
            Your Instagram account must be a Business or Creator account and linked to a Facebook
            Page. Personal Instagram accounts cannot be connected via the API.
          </p>
        </div>
      </div>
    </div>
  )

  const renderWhatsAppContent = () => {
    if (waStep === "provider") {
      return (
        <div className="space-y-4 py-2">
          <div className="rounded-lg border bg-muted/40 p-3">
            <p className="text-sm text-muted-foreground">
              WhatsApp Business requires a BSP (Business Solution Provider). Choose your
              provider below to get started.
            </p>
          </div>

          <div className="space-y-2">
            {WHATSAPP_PROVIDERS.map((provider) => (
              <button
                key={provider.id}
                type="button"
                onClick={() => setWaProvider(provider.id)}
                className={`w-full text-left rounded-lg border p-3 transition-all ${
                  waProvider === provider.id
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50"
                }`}
              >
                <p className="font-medium text-sm">{provider.name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{provider.description}</p>
              </button>
            ))}
          </div>

          <Button
            className="w-full h-11 text-base"
            disabled={!waProvider}
            onClick={() => setWaStep("qr")}
          >
            <QrCode className="mr-2 h-4 w-4" />
            Continue to QR Code
          </Button>
        </div>
      )
    }

    const providerName = WHATSAPP_PROVIDERS.find((p) => p.id === waProvider)?.name ?? waProvider

    return (
      <div className="space-y-4 py-2">
        <div className="flex items-center gap-2 mb-1">
          <Button
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => setWaStep("provider")}
          >
            ← Back
          </Button>
          <span className="text-sm text-muted-foreground">Connecting via {providerName}</span>
        </div>

        <div className="flex flex-col items-center gap-4 py-4">
          <div className="h-48 w-48 rounded-xl border-2 border-dashed border-border bg-muted flex flex-col items-center justify-center gap-3">
            <QrCode className="h-20 w-20 text-muted-foreground/40" />
            <p className="text-xs text-muted-foreground text-center px-4">
              QR code will appear here after connecting your {providerName} account
            </p>
          </div>

          <div className="w-full space-y-2 text-sm text-muted-foreground bg-muted/40 rounded-lg p-4">
            <div className="flex items-start gap-2">
              <Smartphone className="h-4 w-4 shrink-0 mt-0.5 text-foreground" />
              <div className="space-y-1">
                <p className="font-medium text-foreground text-xs">How to connect</p>
                <ol className="text-xs space-y-1 list-decimal list-inside text-muted-foreground">
                  <li>Open WhatsApp on your phone</li>
                  <li>Go to Settings → Linked Devices</li>
                  <li>Tap &quot;Link a Device&quot;</li>
                  <li>Point your camera at the QR code above</li>
                </ol>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2 text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <p className="text-xs">
            WhatsApp Business API via {providerName} is in beta. Full setup requires a verified
            Business Manager account. Contact support for onboarding assistance.
          </p>
        </div>
      </div>
    )
  }

  const renderFacebookContent = () => (
    <div className="space-y-4 py-2">
      {configError && (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium mb-1">Configuration required</p>
            <p className="text-xs opacity-90">{configError}</p>
          </div>
        </div>
      )}

      <Button className="w-full h-11 text-base" onClick={handleOAuthFlow}>
        <ExternalLink className="mr-2 h-4 w-4" />
        Connect with {config.name}
      </Button>

      <p className="text-xs text-center text-muted-foreground">
        You&apos;ll be redirected to {config.name} to authorize Vibe Social
      </p>

      <div className="flex items-start gap-2 text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
        <div>
          <p className="font-medium mb-1 text-foreground">Secure OAuth Connection</p>
          <p className="text-xs">
            Your credentials are never stored on our servers. We only receive an access token
            that allows us to post on your behalf. You can revoke access at any time from your{" "}
            {config.name} settings.
          </p>
        </div>
      </div>
    </div>
  )

  const renderTikTokContent = () => (
    <div className="space-y-4 py-2">
      {configError && (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium mb-1">Configuration required</p>
            <p className="text-xs opacity-90">{configError}</p>
          </div>
        </div>
      )}

      <Button className="w-full h-11 text-base" onClick={handleOAuthFlow}>
        <ExternalLink className="mr-2 h-4 w-4" />
        Connect with TikTok
      </Button>

      <p className="text-xs text-center text-muted-foreground">
        You&apos;ll be redirected to TikTok to authorize Vibe Social
      </p>

      <div className="flex items-start gap-2 text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
        <div>
          <p className="font-medium mb-1 text-foreground">Secure OAuth Connection</p>
          <p className="text-xs">
            Your credentials are never stored on our servers. We only receive an access token
            that allows us to manage your TikTok content. You can revoke access at any time from your TikTok settings.
          </p>
        </div>
      </div>
    </div>
  )

  const renderYouTubeContent = () => (
    <div className="space-y-4 py-2">
      {configError && (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium mb-1">Configuration required</p>
            <p className="text-xs opacity-90">{configError}</p>
          </div>
        </div>
      )}

      <Button className="w-full h-11 text-base" onClick={handleOAuthFlow}>
        <ExternalLink className="mr-2 h-4 w-4" />
        Connect with YouTube
      </Button>

      <p className="text-xs text-center text-muted-foreground">
        You&apos;ll be redirected to Google to authorize YouTube access
      </p>

      <div className="flex items-start gap-2 text-sm text-muted-foreground bg-muted/50 rounded-lg p-3">
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
        <div>
          <p className="font-medium mb-1 text-foreground">YouTube channel required</p>
          <p className="text-xs">
            Your Google account must have an active YouTube channel. Subscribers count and
            analytics will be synced automatically after connecting.
          </p>
        </div>
      </div>
    </div>
  )

  const renderContent = () => {
    if (selectedPlatform === "instagram") return renderInstagramContent()
    if (selectedPlatform === "whatsapp") return renderWhatsAppContent()
    if (selectedPlatform === "tiktok") return renderTikTokContent()
    if (selectedPlatform === "youtube") return renderYouTubeContent()
    return renderFacebookContent()
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          {!initialPlatform && (
            <div className="space-y-2 mb-4">
              <Label>Select Platform</Label>
              <Select value={selectedPlatform} onValueChange={handlePlatformChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a platform" />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(platformConfig) as Platform[]).map((p) => (
                    <SelectItem key={p} value={p}>
                      {platformConfig[p].name}
                      {platformConfig[p].comingSoon && p !== "whatsapp" && " (Coming Soon)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex items-center gap-3 mb-2">
            <PlatformIcon platform={selectedPlatform} size={48} className="rounded-xl" />
            <div>
              <div className="flex items-center gap-2">
                <DialogTitle>Connect {config.name}</DialogTitle>
                {config.comingSoon && selectedPlatform !== "whatsapp" && (
                  <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground border">
                    Coming Soon
                  </span>
                )}
              </div>
              <DialogDescription className="mt-1">{config.description}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {renderContent()}
      </DialogContent>
    </Dialog>
  )
}
