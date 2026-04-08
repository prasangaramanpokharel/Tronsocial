"use client"

import { Card, CardContent } from "@/components/ui/card"
import { PlatformIcon } from "@/components/icons/platform-icons"
import { formatCompactNumber, formatPercentage } from "@/utils/formatting"
import type { PlatformStat } from "@/types/analytics"

const platformColors: Record<string, string> = {
  facebook: "#1877F2",
  instagram: "#E1306C",
  tiktok: "#010101",
  youtube: "#FF0000",
}

const platformDisplayNames: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
}

interface PlatformStatsProps {
  stats: PlatformStat[]
  isLoading: boolean
}

export function PlatformStats({ stats, isLoading }: PlatformStatsProps) {
  return (
    <div className="space-y-3">
      <h2 className="text-sm font-semibold text-muted-foreground px-0.5">By Platform</h2>
      {isLoading ? (
        Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <div className="h-16 w-full rounded bg-muted animate-pulse" />
            </CardContent>
          </Card>
        ))
      ) : stats.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            No platform data available.
            <br />
            Connect an account to get started.
          </CardContent>
        </Card>
      ) : (
        stats.map((stat) => (
          <Card key={stat.platform} className="overflow-hidden">
            <CardContent className="p-4">
              <div className="flex items-center gap-3 mb-3">
                <div
                  className="h-9 w-9 rounded-lg flex items-center justify-center"
                  style={{ backgroundColor: `${platformColors[stat.platform] ?? "#888"}15` }}
                >
                  <PlatformIcon platform={stat.platform} size={24} />
                </div>
                <div>
                  <p className="text-sm font-semibold">{platformDisplayNames[stat.platform] ?? stat.platform}</p>
                  <p className="text-xs text-muted-foreground">{formatCompactNumber(stat.followers)} followers</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-md bg-muted/50 p-2">
                  <p className="text-xs text-muted-foreground">Engagement</p>
                  <p className="text-sm font-semibold">{formatPercentage(stat.engagement)}</p>
                </div>
                <div className="rounded-md bg-muted/50 p-2">
                  <p className="text-xs text-muted-foreground">{stat.platform === "youtube" ? "Views" : "Reach"}</p>
                  <p className="text-sm font-semibold">
                    {formatCompactNumber(stat.platform === "youtube" ? stat.views : stat.reach)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  )
}
