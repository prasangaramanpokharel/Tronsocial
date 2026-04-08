"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Newspaper, ArrowUpDown, CalendarDays, ThumbsUp, MessageSquare, Share2, Eye, BarChart2, TrendingUp, ImageIcon } from "lucide-react"
import { PlatformIcon } from "@/components/icons/platform-icons"
import { formatCompactNumber } from "@/utils/formatting"
import type { TopPost, PostSortKey } from "@/types/analytics"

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

interface AllPostsListProps {
  posts: TopPost[]
  isLoading: boolean
  platformFilter: string
}

export function AllPostsList({ posts, isLoading, platformFilter }: AllPostsListProps) {
  const [sortKey, setSortKey] = useState<PostSortKey>("date")

  const sortedPosts = [...posts].sort((a, b) => {
    if (sortKey === "date") return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    if (sortKey === "reactions") return b.likes - a.likes
    if (sortKey === "reach") return b.reach - a.reach
    if (sortKey === "impressions") return b.impressions - a.impressions
    if (sortKey === "comments") return b.comments - a.comments
    return 0
  })

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Newspaper className="h-4 w-4 text-muted-foreground" />
              All Posts
              {!isLoading && <Badge variant="secondary" className="text-xs font-normal">{posts.length}</Badge>}
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              Published posts{platformFilter !== "all" && <span className="ml-1">· {platformDisplayNames[platformFilter] ?? platformFilter} only</span>}
            </CardDescription>
          </div>
          <div className="flex items-center gap-1 rounded-lg border bg-muted/40 p-1 self-start">
            <ArrowUpDown className="h-3 w-3 text-muted-foreground ml-1 shrink-0" />
            {([
              { key: "date", label: "Newest" },
              { key: "reactions", label: "Reactions" },
              { key: "reach", label: "Reach" },
              { key: "impressions", label: "Impressions" },
              { key: "comments", label: "Comments" },
            ] as { key: PostSortKey; label: string }[]).map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setSortKey(key)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  sortKey === key ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="space-y-0 divide-y px-6 pb-6 pt-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="py-4 flex items-start gap-4">
                <div className="h-10 w-10 rounded-lg bg-muted animate-pulse shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-3/4 rounded bg-muted animate-pulse" />
                  <div className="h-3 w-1/2 rounded bg-muted animate-pulse" />
                  <div className="flex gap-3 mt-2">{Array.from({ length: 5 }).map((_, j) => <div key={j} className="h-6 w-16 rounded bg-muted animate-pulse" />)}</div>
                </div>
              </div>
            ))}
          </div>
        ) : posts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center gap-2 px-6">
            <Newspaper className="h-10 w-10 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">No published posts yet</p>
            <p className="text-xs text-muted-foreground">Posts you publish will appear here with their stats</p>
          </div>
        ) : (
          <div className="divide-y">
            {sortedPosts.map((post) => {
              const totalReactions = post.likes + post.comments + (post.platform !== "youtube" ? post.shares : 0)
              const isYouTube = post.platform === "youtube"
              const isInstagram = post.platform === "instagram"
              const hasMedia = post.mediaUrls?.length > 0
              const pubDate = post.publishedAt
                ? new Date(post.publishedAt).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "—"

              return (
                <div key={post.id} className="flex items-start gap-4 px-6 py-4 hover:bg-muted/30 transition-colors">
                  <div
                    className="h-10 w-10 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                    style={{ backgroundColor: `${platformColors[post.platform] ?? "#888"}15` }}
                  >
                    {hasMedia ? <ImageIcon className="h-4 w-4" style={{ color: platformColors[post.platform] ?? "#888" }} /> : <PlatformIcon platform={post.platform} size={20} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge
                        variant="outline"
                        className="text-[10px] h-4 px-1.5 gap-1"
                        style={{ borderColor: `${platformColors[post.platform] ?? "#888"}50`, color: platformColors[post.platform] ?? "#888" }}
                      >
                        <PlatformIcon platform={post.platform} size={10} />
                        {platformDisplayNames[post.platform] ?? post.platform}
                      </Badge>
                      <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                        <CalendarDays className="h-3 w-3" />
                        {pubDate}
                      </span>
                    </div>
                    <p className="text-sm line-clamp-2 mb-2.5 leading-snug">
                      {post.content ? <span className="text-foreground">{post.content}</span> : <span className="text-muted-foreground italic">No caption</span>}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <div className="flex items-center gap-1 rounded-md bg-pink-500/10 px-2 py-1">
                        <ThumbsUp className="h-3 w-3 text-pink-500" />
                        <span className="text-xs font-semibold text-pink-600 dark:text-pink-400">{formatCompactNumber(post.likes)}</span>
                        <span className="text-[10px] text-muted-foreground">{isYouTube || isInstagram ? "likes" : "reactions"}</span>
                      </div>
                      <div className="flex items-center gap-1 rounded-md bg-blue-500/10 px-2 py-1">
                        <MessageSquare className="h-3 w-3 text-blue-500" />
                        <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">{formatCompactNumber(post.comments)}</span>
                        <span className="text-[10px] text-muted-foreground">comments</span>
                      </div>
                      {!isYouTube && (
                        <div className="flex items-center gap-1 rounded-md bg-green-500/10 px-2 py-1">
                          <Share2 className="h-3 w-3 text-green-500" />
                          <span className="text-xs font-semibold text-green-600 dark:text-green-400">{formatCompactNumber(post.shares)}</span>
                          <span className="text-[10px] text-muted-foreground">{isInstagram ? "saves" : "shares"}</span>
                        </div>
                      )}
                      {(isYouTube ? post.impressions > 0 : post.reach > 0) && (
                        <div className="flex items-center gap-1 rounded-md bg-orange-500/10 px-2 py-1">
                          <Eye className="h-3 w-3 text-orange-500" />
                          <span className="text-xs font-semibold text-orange-600 dark:text-orange-400">{formatCompactNumber(isYouTube ? post.impressions : post.reach)}</span>
                          <span className="text-[10px] text-muted-foreground">{isYouTube ? "views" : "reach"}</span>
                        </div>
                      )}
                      {!isYouTube && post.impressions > 0 && (
                        <div className="flex items-center gap-1 rounded-md bg-cyan-500/10 px-2 py-1">
                          <BarChart2 className="h-3 w-3 text-cyan-500" />
                          <span className="text-xs font-semibold text-cyan-600 dark:text-cyan-400">{formatCompactNumber(post.impressions)}</span>
                          <span className="text-[10px] text-muted-foreground">impressions</span>
                        </div>
                      )}
                      {totalReactions > 0 && (
                        <div className="flex items-center gap-1 rounded-md bg-purple-500/10 px-2 py-1 ml-auto">
                          <TrendingUp className="h-3 w-3 text-purple-500" />
                          <span className="text-xs font-semibold text-purple-600 dark:text-purple-400">{formatCompactNumber(totalReactions)}</span>
                          <span className="text-[10px] text-muted-foreground">total engagement</span>
                        </div>
                      )}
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
