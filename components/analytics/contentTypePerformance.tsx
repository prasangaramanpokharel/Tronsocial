"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Film, ImageIcon, Type, Heart, MessageSquare, Share2, TrendingUp } from "lucide-react"
import { formatCompactNumber } from "@/utils/formatting"
import type { ContentTypeData } from "@/types/analytics"

interface ContentTypePerformanceProps {
  contentTypes: ContentTypeData[]
  isLoading: boolean
}

export function ContentTypePerformance({ contentTypes, isLoading }: ContentTypePerformanceProps) {
  const filtered = contentTypes.filter((ct) => ct.count > 0)
  if (filtered.length === 0 && !isLoading) return null

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <ImageIcon className="h-4 w-4 text-orange-500" />
          Content Type Performance
        </CardTitle>
        <CardDescription className="text-xs">Average engagement by content type — video, image, or text only</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-40 rounded-xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            {filtered.map((ct) => {
              const Icon = ct.type as string === "video" ? Film : ct.type as string === "image" ? ImageIcon : Type
              const color = ct.type as string === "video" ? "text-purple-500" : ct.type as string === "image" ? "text-blue-500" : "text-green-500"
              const bg = ct.type as string === "video" ? "bg-purple-500/10" : ct.type as string === "image" ? "bg-blue-500/10" : "bg-green-500/10"

              return (
                <div key={ct.type} className={`rounded-xl border p-4 ${bg}`}>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="rounded-lg p-1.5 bg-background">
                      <Icon className={`h-4 w-4 ${color}`} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold capitalize">{ct.type}</p>
                      <p className="text-xs text-muted-foreground">{ct.count} posts</p>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <Heart className="h-3 w-3 text-pink-500" />
                        Likes
                      </span>
                      <span className="font-semibold">{formatCompactNumber(ct.avgLikes)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <MessageSquare className="h-3 w-3 text-blue-500" />
                        Comments
                      </span>
                      <span className="font-semibold">{formatCompactNumber(ct.avgComments)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <Share2 className="h-3 w-3 text-green-500" />
                        Shares
                      </span>
                      <span className="font-semibold">{formatCompactNumber(ct.avgShares)}</span>
                    </div>
                    <div className="pt-1 border-t flex justify-between text-xs">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <TrendingUp className="h-3 w-3 text-purple-500" />
                        Total
                      </span>
                      <span className={`font-bold ${color}`}>{formatCompactNumber(ct.avgEngagement)}</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
