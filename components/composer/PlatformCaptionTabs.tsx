"use client"

import { X } from "lucide-react"
import { PlatformIcon } from "@/components/icons/platform-icons"
import { platformInfo } from "./types"
import type { Platform } from "@/types/social"

interface PlatformCaptionTabsProps {
  platforms: Platform[]
  activePlatformTab: Platform | null
  platformCaptions: Partial<Record<Platform, string>>
  onSelectTab: (tab: Platform | null) => void
}

export function PlatformCaptionToggle({
  selectedPlatforms,
  perPlatformMode,
  onToggle,
}: {
  selectedPlatforms: Platform[]
  perPlatformMode: boolean
  onToggle: () => void
}) {
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={onToggle}
        className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
          perPlatformMode
            ? "bg-primary text-primary-foreground border-primary"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <span>Per-platform captions</span>
        {perPlatformMode && <X className="h-3 w-3" />}
      </button>
      {perPlatformMode && (
        <span className="text-xs text-muted-foreground">
          Customize caption for each platform
        </span>
      )}
    </div>
  )
}

export function PlatformCaptionTabs({
  platforms,
  activePlatformTab,
  platformCaptions,
  onSelectTab,
}: PlatformCaptionTabsProps) {
  return (
    <div className="flex items-center gap-1 rounded-lg border bg-muted/30 p-1">
      <button
        onClick={() => onSelectTab(null)}
        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
          activePlatformTab === null
            ? "bg-background text-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        Main
      </button>
      {platforms.map((p) => (
        <button
          key={p}
          onClick={() => onSelectTab(p)}
          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
            activePlatformTab === p
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <PlatformIcon platform={p} size={12} />
          <span className="capitalize">{platformInfo[p]?.name ?? p}</span>
          {platformCaptions[p] && (
            <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
          )}
        </button>
      ))}
    </div>
  )
}
