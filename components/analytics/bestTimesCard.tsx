"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Clock } from "lucide-react"
import { formatCompactNumber } from "@/utils/formatting"
import type { BestTimesData } from "@/types/analytics"

const HOUR_LABELS = Array.from({ length: 24 }, (_, h) =>
  h === 0 ? "12am" : h < 12 ? `${h}am` : h === 12 ? "12pm" : `${h - 12}pm`
)

interface BestTimesCardProps {
  bestTimes: BestTimesData | null
  isLoading: boolean
}

export function BestTimesCard({ bestTimes, isLoading }: BestTimesCardProps) {
  if (!bestTimes) return null

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Clock className="h-4 w-4 text-blue-500" />
          Best Times to Post
        </CardTitle>
        <CardDescription className="text-xs">Based on engagement from published posts</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <div className="space-y-3 py-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-8 rounded bg-muted animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {bestTimes.bestTimes
              .filter((t) => t.avgEngagement > 0)
              .slice(0, 5)
              .map((t, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div
                    className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                      i === 0
                        ? "bg-amber-500/20 text-amber-600"
                        : i === 1
                          ? "bg-slate-400/20 text-slate-500"
                          : i === 2
                            ? "bg-orange-400/20 text-orange-600"
                            : "bg-muted text-muted-foreground"
                    }`}
                  >
                    #{i + 1}
                  </div>
                  <div className="flex-1">
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-medium">{HOUR_LABELS[t.hour]}</span>
                      <span className="text-xs text-muted-foreground">{formatCompactNumber(t.avgEngagement)} avg</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-500"
                        style={{ width: `${Math.min(100, (t.avgEngagement / (bestTimes.bestTimes[0]?.avgEngagement || 1)) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            {bestTimes.bestTimes.filter((t) => t.avgEngagement > 0).length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">Publish more posts to see best times</p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
