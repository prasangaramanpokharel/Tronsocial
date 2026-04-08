"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Trophy, ThumbsUp, MessageSquare, Share2, TrendingUp } from "lucide-react"
import { PlatformIcon } from "@/components/icons/platform-icons"
import { formatCompactNumber } from "@/utils/formatting"
import type { TopPost } from "@/types/analytics"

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

interface TopPostsListProps {
  posts: TopPost[]
}

export function TopPostsList({ posts }: TopPostsListProps) {
  if (posts.length === 0) return null

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-500" />
          Top Posts
          <Badge variant="secondary" className="text-xs font-normal">
            {posts.length}
          </Badge>
        </CardTitle>
        <CardDescription className="text-xs">Highest engagement posts in the selected period</CardDescription>
      </CardHeader>
      <CardContent className="p-0">
        <div className="divide-y">
          {posts.map((post, idx) => {
            const totalEng = post.likes + post.comments + post.shares
            const isYouTube = post.platform === "youtube"
            const pubDate = post.publishedAt
              ? new Date(post.publishedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })
              : "—"

            return (
              <div key={post.id} className="flex items-start gap-4 px-6 py-3 hover:bg-muted/30 transition-colors">
                <div
                  className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 text-xs font-bold mt-0.5 ${
                    idx === 0
                      ? "bg-amber-500/20 text-amber-600"
                      : idx === 1
                        ? "bg-slate-400/20 text-slate-500"
                        : idx === 2
                          ? "bg-orange-400/20 text-orange-600"
                          : "bg-muted text-muted-foreground"
                  }`}
                >
                  #{idx + 1}
                </div>
                <div
                  className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                  style={{ backgroundColor: `${platformColors[post.platform] ?? "#888"}15` }}
                >
                  <PlatformIcon platform={post.platform} size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <span className="text-[10px] font-medium" style={{ color: platformColors[post.platform] }}>
                      {platformDisplayNames[post.platform] ?? post.platform}
                    </span>
                    <span className="text-[10px] text-muted-foreground">{pubDate}</span>
                  </div>
                  <p className="text-sm leading-snug line-clamp-1">
                    {post.content ? (
                      <span className="text-foreground">{post.content}</span>
                    ) : (
                      <span className="text-muted-foreground italic">No caption</span>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <ThumbsUp className="h-3 w-3 text-pink-500" />
                    {formatCompactNumber(post.likes)}
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageSquare className="h-3 w-3 text-blue-500" />
                    {formatCompactNumber(post.comments)}
                  </span>
                  {!isYouTube && (
                    <span className="flex items-center gap-1">
                      <Share2 className="h-3 w-3 text-green-500" />
                      {formatCompactNumber(post.shares)}
                    </span>
                  )}
                  <span className="flex items-center gap-1 font-semibold text-purple-600">
                    <TrendingUp className="h-3 w-3 text-purple-500" />
                    {formatCompactNumber(totalEng)}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
