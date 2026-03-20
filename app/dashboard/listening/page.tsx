"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { usePlan } from "@/hooks/plan/plan"
import { UpgradeModal } from "@/components/billing/UpgradeModal"
import {
  Radio, Plus, X, Trash2, RefreshCw, Search,
  Users, BarChart2, TrendingUp, Lock,
} from "lucide-react"
import { PlatformIcon } from "@/components/icons/platform-icons"
import { useAccounts } from "@/contexts/accountsContext"

interface Keyword {
  id: string
  keyword: string
  platform: string | null
  is_active: boolean
  created_at: string
}

interface Mention {
  id: string
  platform: string
  content: string
  author: string
  url: string | null
  sentiment: "positive" | "neutral" | "negative"
  found_at: string
  keyword: string
}

interface ListeningResponse {
  keywords: Keyword[]
  mentions: Mention[]
}

const PLATFORMS = ["all", "facebook", "instagram", "tiktok", "youtube"] as const
type PlatformFilter = (typeof PLATFORMS)[number]

const sentimentConfig = {
  positive: { label: "Positive", color: "bg-green-500/15 text-green-700 dark:text-green-400", dot: "bg-green-500" },
  neutral:  { label: "Neutral",  color: "bg-gray-500/15 text-gray-700 dark:text-gray-400",  dot: "bg-gray-400" },
  negative: { label: "Negative", color: "bg-red-500/15 text-red-700 dark:text-red-400",     dot: "bg-red-500" },
}

export default function ListeningPage() {
  const { accounts } = useAccounts()
  const { hasFeature, isLoading: planLoading, plan } = usePlan()
  const [upgradeOpen, setUpgradeOpen] = useState(false)
  const [upgradeTrigger, setUpgradeTrigger] = useState<string>("")
  
  const connectedPlatforms = [...new Set(accounts.map((a) => a.platform))] as PlatformFilter[]
  const [data, setData] = useState<ListeningResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isAdding, setIsAdding] = useState(false)
  const [keywordInput, setKeywordInput] = useState("")
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>("all")
  const [mentionFilter, setMentionFilter] = useState<"all" | "positive" | "neutral" | "negative">("all")
  const [error, setError] = useState<string | null>(null)
  const [competitorInput, setCompetitorInput] = useState("")
  const [competitors, setCompetitors] = useState<{ handle: string; followers: string; postsPerWeek: number; avgEngagement: string }[]>([])

  const canUseSocialListening = !planLoading && hasFeature("listening:basic")
  const canViewCompetitors = !planLoading && hasFeature("listening:competitors")
  
  const handleUpgradeClick = (trigger: string) => {
    setUpgradeTrigger(trigger)
    setUpgradeOpen(true)
  }

  const fetchData = useCallback(async () => {
    setIsLoading(true); setError(null)
    setIsLoading(true); setError(null)
    try {
      const res = await fetch("/api/v1/listening", { credentials: "include" })
      if (!res.ok) throw new Error(`Request failed (${res.status})`)
      setData(await res.json())
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load")
    } finally { setIsLoading(false) }
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  const handleAddKeyword = async () => {
    const kw = keywordInput.trim()
    if (!kw) return
    setIsAdding(true)
    try {
      const res = await fetch("/api/v1/listening", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          keyword: kw,
          platform: platformFilter === "all" ? null : platformFilter,
        }),
      })
      if (!res.ok) throw new Error("Failed to add keyword")
      setKeywordInput("")
      await fetchData()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to add keyword")
    } finally { setIsAdding(false) }
  }

  const handleDeleteKeyword = async (id: string) => {
    try {
      await fetch(`/api/v1/listening?id=${id}`, { method: "DELETE", credentials: "include" })
      await fetchData()
    } catch { }
  }

  const handleAddCompetitor = () => {
    const handle = competitorInput.trim()
    if (!handle) return
    const formatted = handle.startsWith("@") ? handle : `@${handle}`
    if (!competitors.find((c) => c.handle === formatted)) {
      setCompetitors((prev) => [
        ...prev,
        { handle: formatted, followers: "—", postsPerWeek: 0, avgEngagement: "—" },
      ])
    }
    setCompetitorInput("")
  }

  const keywords = data?.keywords ?? []
  const mentions = (data?.mentions ?? []).filter(
    (m) =>
      (platformFilter === "all" || m.platform === platformFilter) &&
      (mentionFilter === "all" || m.sentiment === mentionFilter)
  )

  return (
    <div className="p-6">
      <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Radio className="h-5 w-5 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">Social Listening</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Monitor brand mentions, track keywords, and understand audience sentiment
          </p>
        </div>
        {canUseSocialListening && (
          <Button variant="outline" size="sm" onClick={fetchData} disabled={isLoading}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        )}
      </div>

      {!canUseSocialListening && !planLoading && (
        <Card className="border-dashed border-2">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Lock className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-xl font-semibold mb-2">Social Listening</h3>
            <p className="text-sm text-muted-foreground text-center mb-6 max-w-lg">
              Track mentions of your brand across social platforms, monitor keywords, and analyze sentiment with Social Listening.
            </p>
            <Button onClick={() => handleUpgradeClick("listening:basic")} size="lg">
              Upgrade to Pro
            </Button>
          </CardContent>
        </Card>
      )}

      {canUseSocialListening && (
        <>
          {error && (
            <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
              {error}
            </div>
          )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Search className="h-4 w-4 text-primary" />
              Tracked Keywords
              <Badge variant="secondary" className="text-xs font-normal ml-auto">{keywords.length}</Badge>
            </CardTitle>
            <CardDescription className="text-xs">Monitor mentions of keywords across platforms</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              <div className="flex gap-2">
                <Input
                  placeholder="Add keyword or #hashtag…"
                  value={keywordInput}
                  onChange={(e) => setKeywordInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleAddKeyword() }}
                  className="h-8 text-sm flex-1"
                />
                <Button size="sm" className="h-8 px-3" onClick={handleAddKeyword} disabled={isAdding || !keywordInput.trim()}>
                  {isAdding ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
                </Button>
              </div>

              <div className="flex items-center gap-1 flex-wrap">
                {PLATFORMS.map((p) => {
                  const isConnected = p !== "all" && connectedPlatforms.includes(p)
                  return (
                    <button
                      key={p}
                      onClick={() => setPlatformFilter(p)}
                      className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors border ${
                        platformFilter === p
                          ? "bg-primary text-primary-foreground border-primary"
                          : "text-muted-foreground border-border hover:text-foreground"
                      }`}
                    >
                      {p !== "all" && <PlatformIcon platform={p} size={10} />}
                      <span className="capitalize">{p}</span>
                      {isConnected && (
                        <span className="h-1.5 w-1.5 rounded-full bg-green-500 ml-0.5 shrink-0" />
                      )}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="space-y-1.5 max-h-[320px] overflow-y-auto">
              {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-9 rounded-lg bg-muted animate-pulse" />
                ))
              ) : keywords.length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  <Search className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  <p>No keywords yet.</p>
                  {connectedPlatforms.length > 0 ? (
                    <p className="text-xs mt-1">
                      Monitoring{" "}
                      {connectedPlatforms.map((p, i) => (
                        <span key={p} className="inline-flex items-center gap-0.5">
                          {i > 0 && <span className="mx-0.5">&</span>}
                          <PlatformIcon platform={p} size={10} />
                          <span className="capitalize ml-0.5">{p}</span>
                        </span>
                      ))}
                    </p>
                  ) : (
                    <p className="text-xs mt-1">Add one above to start tracking.</p>
                  )}
                </div>
              ) : (
                keywords.map((kw) => (
                  <div
                    key={kw.id}
                    className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 group"
                  >
                    <div className={`h-1.5 w-1.5 rounded-full shrink-0 ${kw.is_active ? "bg-green-500" : "bg-gray-400"}`} />
                    <span className="flex-1 text-sm font-medium truncate">{kw.keyword}</span>
                    {kw.platform && (
                      <PlatformIcon platform={kw.platform} size={13} />
                    )}
                    <button
                      onClick={() => handleDeleteKeyword(kw.id)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Radio className="h-4 w-4 text-orange-500" />
                  Mentions Feed
                  <Badge variant="secondary" className="text-xs font-normal">{mentions.length}</Badge>
                </CardTitle>
                <CardDescription className="text-xs">Recent keyword mentions found in your posts and activity</CardDescription>
              </div>

              <div className="flex items-center gap-1 rounded-lg border bg-muted/40 p-1 shrink-0">
                {(["all","positive","neutral","negative"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setMentionFilter(s)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                      mentionFilter === s ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                    }`}
                  >{s}</button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="space-y-0 divide-y px-6 pb-4 pt-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="py-3">
                    <div className="h-3 w-1/3 rounded bg-muted animate-pulse mb-2" />
                    <div className="h-3 w-full rounded bg-muted animate-pulse" />
                  </div>
                ))}
              </div>
            ) : mentions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center gap-2 px-6">
                <Radio className="h-10 w-10 text-muted-foreground opacity-40" />
                <p className="text-sm text-muted-foreground">No mentions found</p>
                <p className="text-xs text-muted-foreground">
                  {keywords.length === 0
                    ? "Add keywords to start tracking mentions"
                    : "Mentions will appear here as they are found"}
                </p>
              </div>
            ) : (
              <div className="divide-y max-h-[400px] overflow-y-auto">
                {mentions.map((mention) => {
                  const sentiment = sentimentConfig[mention.sentiment] ?? sentimentConfig.neutral
                  const timeAgo = new Date(mention.found_at).toLocaleDateString("en-US", {
                    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
                  })
                  return (
                    <div key={mention.id} className="flex gap-3 px-6 py-3 hover:bg-muted/30 transition-colors">
                      <div className="shrink-0 mt-0.5">
                        <PlatformIcon platform={mention.platform} size={18} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="text-xs font-medium text-foreground">{mention.author}</span>
                          <span className="text-[10px] text-muted-foreground">{timeAgo}</span>
                          <Badge className={`text-[10px] h-4 px-1.5 border-0 ${sentiment.color}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${sentiment.dot} mr-1 inline-block`} />
                            {sentiment.label}
                          </Badge>
                          <Badge variant="outline" className="text-[10px] h-4 px-1.5 ml-auto">
                            {mention.keyword}
                          </Badge>
                        </div>
                        <p className="text-sm text-foreground line-clamp-2">{mention.content}</p>
                        {mention.url && (
                          <a
                            href={mention.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10px] text-primary hover:underline mt-0.5 block truncate"
                          >
                            {mention.url}
                          </a>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="h-4 w-4 text-purple-500" />
                Competitor Comparison
                <Badge variant="outline" className="text-[10px] h-4 px-1.5 text-muted-foreground">
                  Coming soon: live data
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs">Compare follower counts and engagement with competitors</CardDescription>
            </div>
            <div className="flex gap-2 shrink-0">
              <Input
                placeholder="@handle"
                value={competitorInput}
                onChange={(e) => setCompetitorInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") handleAddCompetitor() }}
                className="h-8 text-sm w-32"
              />
              <Button size="sm" className="h-8" onClick={handleAddCompetitor} disabled={!competitorInput.trim()}>
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left px-6 py-2.5 text-xs font-semibold text-muted-foreground">Handle</th>
                  <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground">
                    <span className="flex items-center justify-end gap-1"><Users className="h-3 w-3" />Followers</span>
                  </th>
                  <th className="text-right px-4 py-2.5 text-xs font-semibold text-muted-foreground">
                    <span className="flex items-center justify-end gap-1"><BarChart2 className="h-3 w-3" />Posts/Week</span>
                  </th>
                  <th className="text-right px-6 py-2.5 text-xs font-semibold text-muted-foreground">
                    <span className="flex items-center justify-end gap-1"><TrendingUp className="h-3 w-3" />Avg Engagement</span>
                  </th>
                  <th className="px-4 py-2.5 w-8" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {competitors.map((c) => (
                  <tr key={c.handle} className="hover:bg-muted/20 transition-colors">
                    <td className="px-6 py-3 font-medium text-primary">{c.handle}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{c.followers}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{c.postsPerWeek || "—"}</td>
                    <td className="px-6 py-3 text-right">
                      <span className={`font-semibold ${
                        c.avgEngagement === "—" ? "text-muted-foreground"
                        : parseFloat(c.avgEngagement) >= 3 ? "text-green-600" : "text-orange-500"
                      }`}>{c.avgEngagement}</span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        onClick={() => setCompetitors((prev) => prev.filter((x) => x.handle !== c.handle))}
                        className="text-muted-foreground hover:text-destructive transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {competitors.length === 0 && (
              <div className="py-10 text-center text-sm text-muted-foreground">
                Add competitor handles above to compare
              </div>
            )}
          </div>
        </CardContent>
      </Card>
        </>
      )}
      
      <UpgradeModal 
        open={upgradeOpen} 
        onClose={() => setUpgradeOpen(false)} 
        trigger={upgradeTrigger} 
      />
      </div>
    </div>
  )
}
