"use client"

import { useState, useEffect } from "react"
import { Badge } from "@/components/ui/badge"
import Image from "next/image"
import { MoreHorizontal, Heart, MessageCircle, Share2, ThumbsUp, Bookmark, Image as ImageIcon } from "lucide-react"
import { PlatformIcon } from "@/components/icons/platform-icons"
import type { Platform, SocialAccount } from "@/types/social"

interface PreviewPanelProps {
  selectedAccount: SocialAccount | undefined
  activeContent: string
  previewImageUrl: string | null
  previewVideoUrl: string | null
  mediaFilesCount: number
  perPlatformMode: boolean
  platformCaptions: Partial<Record<Platform, string>>
  isRecurring: boolean
  isEvergreen: boolean
  recurringFrequency: string
  selectedAccountsCount: number
}

export function PreviewPanel({
  selectedAccount,
  activeContent,
  previewImageUrl,
  previewVideoUrl,
  mediaFilesCount,
  perPlatformMode,
  platformCaptions,
  isRecurring,
  isEvergreen,
  recurringFrequency,
  selectedAccountsCount,
}: PreviewPanelProps) {
  const [avatarError, setAvatarError] = useState(false)

  useEffect(() => {
    setAvatarError(false)
  }, [selectedAccount?.accountId])

  const now = new Date()
  const timeLabel = `Today at ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`

  const showAvatar = selectedAccount?.avatarUrl && !avatarError

  return (
    <div className="w-[380px] shrink-0 flex flex-col bg-muted/20">
      <div className="px-6 py-4 border-b shrink-0">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Preview</h2>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col items-center">
        {!selectedAccount ? (
          <div className="flex flex-col items-center justify-center flex-1 text-center px-4">
            <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
              <ImageIcon className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium text-muted-foreground">Select an account</p>
            <p className="text-xs text-muted-foreground/70 mt-1">Your post preview will appear here</p>
          </div>
        ) : (
          <div className="w-full max-w-[320px]">
            <div className="flex items-center gap-2 mb-3">
              <PlatformIcon platform={selectedAccount.platform} size={15} />
              <span className="text-xs font-semibold text-muted-foreground capitalize">
                {selectedAccount.platform} Preview
              </span>
              {selectedAccountsCount > 1 && (
                <Badge variant="secondary" className="text-[10px] h-4 px-1.5 ml-auto">
                  +{selectedAccountsCount - 1} more
                </Badge>
              )}
              {selectedAccountsCount <= 1 && perPlatformMode && platformCaptions[selectedAccount.platform] && (
                <Badge variant="secondary" className="text-[10px] h-4 px-1.5 ml-auto">
                  Custom caption
                </Badge>
              )}
            </div>

            {(isRecurring || isEvergreen) && (
              <div className="flex gap-1.5 mb-2 flex-wrap">
                {isRecurring && (
                  <Badge variant="outline" className="text-[10px] h-5 px-2 border-blue-500/40 text-blue-600">
                    Repeats {recurringFrequency}
                  </Badge>
                )}
                {isEvergreen && (
                  <Badge variant="outline" className="text-[10px] h-5 px-2 border-green-500/40 text-green-600">
                    Evergreen
                  </Badge>
                )}
              </div>
            )}

            <div className="rounded-xl border bg-background shadow-sm overflow-hidden">
              <div className="flex items-start gap-2.5 p-3.5">
                {showAvatar ? (
                  <Image
                    src={selectedAccount.avatarUrl!}
                    alt={selectedAccount.displayName ?? ""}
                    width={36}
                    height={36}
                    unoptimized
                    className="w-9 h-9 rounded-full shrink-0 object-cover"
                    onError={() => setAvatarError(true)}
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary/40 to-primary/80 shrink-0 flex items-center justify-center text-xs font-bold text-primary-foreground">
                    {selectedAccount.displayName?.[0]?.toUpperCase() ?? "?"}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold leading-tight">{selectedAccount.displayName}</p>
                  <p className="text-xs text-muted-foreground">{timeLabel}</p>
                </div>
                <MoreHorizontal className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
              </div>

              <div className="px-3.5 pb-3">
                <p className="text-sm leading-relaxed whitespace-pre-wrap break-words text-foreground">
                  {activeContent || (
                    <span className="text-muted-foreground/50 italic">Your post content will appear here…</span>
                  )}
                </p>
              </div>

              {previewVideoUrl ? (
                <div className="aspect-video w-full bg-black overflow-hidden relative">
                  <video
                    src={previewVideoUrl}
                    className="w-full h-full object-contain"
                    muted
                    controls
                    preload="metadata"
                  />
                  {mediaFilesCount > 1 && (
                    <div className="absolute top-2 right-2 bg-black/70 text-white text-[10px] font-medium px-1.5 py-0.5 rounded-full">
                      +{mediaFilesCount - 1} more
                    </div>
                  )}
                </div>
              ) : previewImageUrl ? (
                <div className="aspect-video w-full bg-muted overflow-hidden relative">
                  <Image src={previewImageUrl} alt="Media preview" width={800} height={450} unoptimized className="w-full h-full object-cover" />
                  {mediaFilesCount > 1 && (
                    <div className="absolute top-2 right-2 bg-black/70 text-white text-[10px] font-medium px-1.5 py-0.5 rounded-full">
                      +{mediaFilesCount - 1} more
                    </div>
                  )}
                </div>
              ) : null}

              <div className="px-3.5 py-2.5 border-t">
                <PlatformEngagement platform={selectedAccount.platform} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function PlatformEngagement({ platform }: { platform: Platform }) {
  if (platform === "facebook") {
    return (
      <div className="flex items-center justify-around text-muted-foreground">
        <button className="flex items-center gap-1.5 text-xs hover:text-blue-600 transition-colors py-1 px-2 rounded hover:bg-blue-50 dark:hover:bg-blue-950">
          <ThumbsUp className="h-3.5 w-3.5" /> Like
        </button>
        <button className="flex items-center gap-1.5 text-xs hover:text-foreground transition-colors py-1 px-2 rounded hover:bg-accent">
          <MessageCircle className="h-3.5 w-3.5" /> Comment
        </button>
        <button className="flex items-center gap-1.5 text-xs hover:text-foreground transition-colors py-1 px-2 rounded hover:bg-accent">
          <Share2 className="h-3.5 w-3.5" /> Share
        </button>
      </div>
    )
  }
  if (platform === "instagram") {
    return (
      <div className="flex items-center justify-between text-muted-foreground">
        <div className="flex items-center gap-3">
          <button className="hover:text-red-500 transition-colors"><Heart className="h-5 w-5" /></button>
          <button className="hover:text-foreground transition-colors"><MessageCircle className="h-5 w-5" /></button>
          <button className="hover:text-foreground transition-colors"><Share2 className="h-5 w-5" /></button>
        </div>
        <button className="hover:text-foreground transition-colors"><Bookmark className="h-5 w-5" /></button>
      </div>
    )
  }
  if (platform === "tiktok") {
    return (
      <div className="flex items-center gap-4 text-muted-foreground text-xs">
        <button className="flex flex-col items-center gap-0.5 hover:text-red-500 transition-colors">
          <Heart className="h-5 w-5" /><span>Like</span>
        </button>
        <button className="flex flex-col items-center gap-0.5 hover:text-foreground transition-colors">
          <MessageCircle className="h-5 w-5" /><span>Comment</span>
        </button>
        <button className="flex flex-col items-center gap-0.5 hover:text-foreground transition-colors">
          <Bookmark className="h-5 w-5" /><span>Favorite</span>
        </button>
        <button className="flex flex-col items-center gap-0.5 hover:text-foreground transition-colors ml-auto">
          <Share2 className="h-5 w-5" /><span>Share</span>
        </button>
      </div>
    )
  }
  if (platform === "youtube") {
    return (
      <div className="flex items-center gap-2 text-muted-foreground text-xs">
        <button className="flex items-center gap-1 hover:text-foreground transition-colors px-2 py-1 rounded-full border hover:border-foreground/40">
          <ThumbsUp className="h-3.5 w-3.5" /> Like
        </button>
        <button className="flex items-center gap-1 hover:text-foreground transition-colors px-2 py-1 rounded-full border hover:border-foreground/40">
          <MessageCircle className="h-3.5 w-3.5" /> Comment
        </button>
        <button className="flex items-center gap-1 hover:text-foreground transition-colors px-2 py-1 rounded-full border hover:border-foreground/40 ml-auto">
          <Share2 className="h-3.5 w-3.5" /> Share
        </button>
      </div>
    )
  }
  return null
}
