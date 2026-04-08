"use client"

import { Button } from "@/components/ui/button"
import { PlatformIcon } from "@/components/icons/platform-icons"
import type { SocialAccount } from "@/types/social"

const platformDisplayNames: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
}

interface AnalyticsFiltersProps {
  timeRange: "1d" | "7d" | "14d" | "28d" | "30d" | "90d"
  onTimeRangeChange: (range: "1d" | "7d" | "14d" | "28d" | "30d" | "90d") => void
  platformFilter: string
  onPlatformChange: (platform: string) => void
  accountFilter: string
  onAccountChange: (accountId: string) => void
  accountsLoading: boolean
  connectedPlatforms: string[]
  accountsForPlatform: SocialAccount[]
}

export function AnalyticsFilters({
  timeRange,
  onTimeRangeChange,
  platformFilter,
  onPlatformChange,
  accountFilter,
  onAccountChange,
  accountsLoading,
  connectedPlatforms,
  accountsForPlatform,
}: AnalyticsFiltersProps) {
  return (
    <div className="space-y-4">
      {/* Platform Selector */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Select Page</p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
            <button
              onClick={() => onPlatformChange("all")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                platformFilter === "all" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All Platforms
            </button>
            {accountsLoading && connectedPlatforms.length === 0 ? (
              <div className="flex items-center gap-1 px-2">
                <div className="h-5 w-16 rounded bg-muted animate-pulse" />
                <div className="h-5 w-16 rounded bg-muted animate-pulse" />
              </div>
            ) : (
              connectedPlatforms.map((p) => (
                <button
                  key={p}
                  onClick={() => {
                    onPlatformChange(p)
                    onAccountChange("all")
                  }}
                  className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                    platformFilter === p ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <PlatformIcon platform={p} size={14} />
                  <span>{platformDisplayNames[p] ?? p}</span>
                </button>
              ))
            )}
          </div>

          {accountsForPlatform.length > 0 && (
            <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
              <button
                onClick={() => onAccountChange("all")}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  accountFilter === "all" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                All Accounts
              </button>
              {accountsForPlatform.map((account) => (
                <button
                  key={account.id}
                  onClick={() => onAccountChange(account.accountId)}
                  className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors truncate max-w-[200px] ${
                    accountFilter === account.accountId ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                  }`}
                  title={account.displayName}
                >
                  <span className="truncate">{account.displayName}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Time Range Selector */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Time Range</p>
        <div className="flex items-center gap-1 rounded-lg border bg-card p-1">
          {(["1d", "7d", "14d", "28d", "30d", "90d"] as const).map((r) => (
            <button
              key={r}
              onClick={() => onTimeRangeChange(r)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                timeRange === r ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {r === "1d" ? "Today" : r === "7d" ? "7D" : r === "14d" ? "14D" : r === "28d" ? "28D" : r === "30d" ? "30D" : "90D"}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
