"use client"

import { useState } from "react"
import useSWR from "swr"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import {
  TrendingUp, Users, MessageSquare, Calendar, Heart, Share2, Eye,
  PlugZap, Crown, ArrowRight, Utensils, ShoppingBag,
  Video, Building2, Coins, Smartphone, BarChart2, Mic, PenSquare,
} from "lucide-react"
import { formatCompactNumber } from "@/utils/formatting"
import { useAccounts } from "@/contexts/accountsContext"
import { useAuth } from "@/contexts/authContext"
import { usePlan } from "@/hooks/plan/plan"
import { PlatformIcon } from "@/components/icons/platform-icons"
import type { PostRecord } from "@/types/social"
import Link from "next/link"

const fetcher = async (url: string) => {
  const r = await fetch(url, { credentials: "include" })
  if (!r.ok) throw new Error(`Request failed (${r.status})`)
  return r.json()
}

interface AnalyticsPost {
  id: string
  content: string
  platform: string
  publishedAt: string
  mediaUrls: string[]
  likes: number
  comments: number
  shares: number
  reach: number
  impressions: number
}

function usePostsData() {
  const { data, error, isLoading } = useSWR<{ posts: PostRecord[] }>(
    "/api/v1/posts",
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 60_000, keepPreviousData: true }
  )
  return { posts: data?.posts ?? [], isLoading, error: error?.message ?? null }
}

function useRecentPublishedPosts(enabled: boolean) {
  const { data, isLoading } = useSWR<{ allPosts: AnalyticsPost[] }>(
    enabled ? "/api/v1/analytics?range=30d&platform=all" : null,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 120_000 }
  )
  return { livePosts: data?.allPosts?.slice(0, 5) ?? [], isLoading }
}

const PLAN_COLORS: Record<string, string> = {
  Free: "bg-muted text-muted-foreground",
  Pro: "bg-blue-500/15 text-blue-600",
  Team: "bg-purple-500/15 text-purple-600",
}

interface Template {
  id: string
  label: string
  icon: React.ReactNode
  description: string
  platform: string
  posts: Array<{ content: string; offsetDays: number }>
}

function getNextWeekDate(offsetDays: number): string {
  const d = new Date()
  const day = d.getDay()
  const daysUntilMonday = day === 0 ? 1 : 8 - day
  d.setDate(d.getDate() + daysUntilMonday + offsetDays)
  d.setHours(10, 0, 0, 0)
  return d.toISOString()
}

const TEMPLATES: Template[] = [
  {
    id: "restaurant",
    label: "Restaurant",
    icon: <Utensils className="size-6" />,
    description: "Daily specials, behind-the-scenes, and weekend promos",
    platform: "instagram",
    posts: [
      { content: "Today's special: Chef's seasonal pasta with fresh herbs. Come taste the difference! 🍝 #DailySpecial #FreshFood", offsetDays: 0 },
      { content: "Behind the scenes: Our kitchen team prepping tonight's service. Hard work and passion in every dish! 👨‍🍳 #BehindTheScenes", offsetDays: 2 },
      { content: "Weekend is here! Join us for our special prix-fixe dinner. Reserve your table now — link in bio 🥂 #WeekendVibes", offsetDays: 4 },
    ],
  },
  {
    id: "localshop",
    label: "Local Shop",
    icon: <ShoppingBag className="size-6" />,
    description: "New arrivals, customer spotlights, and sale alerts",
    platform: "facebook",
    posts: [
      { content: "New arrivals just dropped! Stop by and check out our latest collection. Limited quantities available 🛍️ #NewArrival #ShopLocal", offsetDays: 0 },
      { content: "Customer love: Thank you to all our amazing regulars! Your support means the world to us ❤️ #CustomerAppreciation", offsetDays: 2 },
      { content: "Flash sale this weekend — 20% off storewide! Don't miss out. Tag a friend who needs to know 🎉 #FlashSale #Weekend", offsetDays: 4 },
    ],
  },
  {
    id: "creator",
    label: "Creator",
    icon: <Video className="size-6" />,
    description: "Content drops, polls, and community engagement",
    platform: "youtube",
    posts: [
      { content: "New video dropping soon! I've been working on something special for you all — stay tuned 🎬 #NewVideo #Creator", offsetDays: 0 },
      { content: "Quick poll: What content do you want to see next? Drop your vote in the comments! 🗳️ #CommunityPoll", offsetDays: 2 },
      { content: "Friday vlog is LIVE! Go watch and let me know your thoughts in the comments 👇 #Vlog #FridayContent", offsetDays: 4 },
    ],
  },
  {
    id: "agency",
    label: "Agency",
    icon: <Building2 className="size-6" />,
    description: "Case studies, tips, and thought leadership",
    platform: "facebook",
    posts: [
      { content: "Case study: How we helped a client 3x their engagement in 30 days. Read the full breakdown 📊 #CaseStudy #Marketing", offsetDays: 0 },
      { content: "Top 3 social media mistakes we see every week — and how to fix them 🧵 Thread below 👇 #MarketingTips", offsetDays: 2 },
      { content: "Thought leadership Friday: The future of social media is community-first. Here's what that means for brands 💡 #ThoughtLeadership", offsetDays: 4 },
    ],
  },
  {
    id: "crypto",
    label: "Crypto",
    icon: <Coins className="size-6" />,
    description: "Market updates, project news, and community calls",
    platform: "instagram",
    posts: [
      { content: "Market update: Key levels to watch this week 📈 Always DYOR — not financial advice. #Crypto #MarketUpdate", offsetDays: 0 },
      { content: "Project spotlight: This week we're highlighting a promising protocol in the DeFi space. Let's break it down 🔍 #DeFi #Crypto", offsetDays: 2 },
      { content: "Community call this Friday! Join us live to discuss the roadmap and answer your questions 🎙️ #CommunityCall", offsetDays: 4 },
    ],
  },
  {
    id: "general",
    label: "General",
    icon: <Smartphone className="size-6" />,
    description: "Inspiration, tips, and audience engagement",
    platform: "instagram",
    posts: [
      { content: "Monday motivation: Every expert was once a beginner. Keep going 💪 #MondayMotivation #Inspiration", offsetDays: 0 },
      { content: "Mid-week tip: Consistency beats perfection every time. Show up even when it's hard 🌟 #Tips #Growth", offsetDays: 2 },
      { content: "Friday check-in: What's one win you had this week? Share below! 👇 #FridayVibes #Community", offsetDays: 4 },
    ],
  },
]


const PLAYBOOKS = [
  {
    id: "listen",
    label: "Social Listening",
    description: "Track mentions & keywords",
    href: "/dashboard/listening",
    icon: <Mic className="size-5" />,
    color: "text-[#D0001B]",
    bg: "bg-[#D0001B]/10",
  },
  {
    id: "analytics",
    label: "Analytics",
    description: "Best times, growth & content performance",
    href: "/dashboard/analytics",
    icon: <BarChart2 className="size-5" />,
    color: "text-[#1A2B6B]",
    bg: "bg-[#1A2B6B]/10",
  },
  {
    id: "composer",
    label: "Create Content",
    description: "Write, preview & publish instantly",
    href: "/dashboard/composer",
    icon: <PenSquare className="size-5" />,
    color: "text-[#D0001B]",
    bg: "bg-[#D0001B]/10",
  },
]

interface TemplatePickerProps {
  open: boolean
  onClose: () => void
  accountsByPlatform: Record<string, string>
}

function TemplatePicker({ open, onClose, accountsByPlatform }: TemplatePickerProps) {
  const [selected, setSelected] = useState<string | null>(null)
  const [applying, setApplying] = useState(false)
  const [applyError, setApplyError] = useState<string | null>(null)

  const handleApply = async () => {
    if (!selected) return
    const tmpl = TEMPLATES.find((t) => t.id === selected)
    if (!tmpl) return

    setApplying(true)
    setApplyError(null)

    try {
      const accountId = accountsByPlatform[tmpl.platform]
      if (!accountId) {
        setApplyError(`No connected ${tmpl.platform} account found. Please connect one first.`)
        setApplying(false)
        return
      }
      const rows = tmpl.posts.map((p) => ({
        platform: tmpl.platform,
        account_ids: [accountId],
        content: p.content,
        scheduled_at: getNextWeekDate(p.offsetDays),
        status: "scheduled",
      }))

      const res = await fetch("/api/v1/posts/bulk", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ posts: rows }),
      })

      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        throw new Error((json as { error?: string }).error ?? `Failed (${res.status})`)
      }

      onClose()
    } catch (err: unknown) {
      setApplyError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setApplying(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Pick a Content Template</DialogTitle>
          <DialogDescription>
            Choose a template to schedule 3 posts (Mon / Wed / Fri next week) instantly.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-2">
          {TEMPLATES.map((tmpl) => (
            <button
              key={tmpl.id}
              onClick={() => setSelected(tmpl.id)}
              className={`rounded-xl border p-4 text-left transition-all hover:border-primary/50 hover:bg-primary/5 ${
                selected === tmpl.id
                  ? "border-primary bg-primary/10 ring-1 ring-primary"
                  : "border-border"
              }`}
            >
              <div className="mb-2 text-2xl">{tmpl.icon}</div>
              <p className="font-semibold text-sm">{tmpl.label}</p>
              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{tmpl.description}</p>
            </button>
          ))}
        </div>

        {applyError && (
          <p className="text-sm text-destructive mt-1">{applyError}</p>
        )}

        <div className="flex justify-end gap-2 mt-4">
          <Button variant="outline" onClick={onClose} disabled={applying}>
            Cancel
          </Button>
          <Button onClick={handleApply} disabled={!selected || applying}>
            {applying ? "Scheduling…" : "Apply Template"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default function DashboardPage() {
  const { user } = useAuth()
  const { accounts, isLoading: accountsLoading } = useAccounts()
  const { posts, isLoading: postsLoading, error } = usePostsData()
  const { plan, usage, isLoading: planLoading } = usePlan()

  const [templateOpen, setTemplateOpen] = useState(false)

  const isLoading = accountsLoading || postsLoading

  const totalFollowers = accounts.reduce((sum, acc) => sum + (acc.followersCount ?? 0), 0)
  const scheduledPosts = posts.filter((p) => p.status === "scheduled")
  const publishedPosts = posts.filter((p) => p.status === "published")

  // Fetch live published posts from analytics when local posts table is empty
  const localPostsEmpty = !postsLoading && posts.length === 0
  const { livePosts, isLoading: livePostsLoading } = useRecentPublishedPosts(localPostsEmpty)

  const recentPostsLoading = isLoading || (localPostsEmpty && livePostsLoading)

  const planName = plan?.name ?? "Free"
  const planColorClass = PLAN_COLORS[planName] ?? PLAN_COLORS.Free
  const postLimit = plan?.postLimit ?? 5
  const postsUsed = usage?.postsThisMonth ?? 0
  const usagePct = postLimit > 0 ? Math.min(100, Math.round((postsUsed / postLimit) * 100)) : 0

  const stats = [
    {
      name: "Total Followers",
      value: totalFollowers,
      change: `${accounts.length} account${accounts.length !== 1 ? "s" : ""} connected`,
      icon: Users,
      color: "text-[#1A2B6B]",
      bg: "bg-[#1A2B6B]/10",
    },
    {
      name: "Scheduled Posts",
      value: scheduledPosts.length,
      change: `${publishedPosts.length} published total`,
      icon: Calendar,
      color: "text-[#D0001B]",
      bg: "bg-[#D0001B]/10",
    },
    {
      name: "Total Posts",
      value: posts.length > 0 ? posts.length : livePosts.length > 0 ? livePosts.length : 0,
      change: publishedPosts.length > 0
        ? `${publishedPosts.length} published`
        : livePosts.length > 0
        ? `${livePosts.length} synced from platform`
        : "0 published",
      icon: TrendingUp,
      color: "text-[#1A2B6B]",
      bg: "bg-[#1A2B6B]/10",
    },
    {
      name: "Connected Accounts",
      value: accounts.length,
      change: accounts.length > 0 ? "All active" : "None connected",
      icon: MessageSquare,
      color: "text-[#D0001B]",
      bg: "bg-[#D0001B]/10",
    },
  ]

  const recentPosts = posts.slice(0, 5)
  const firstName = user?.name?.split(" ")[0] ?? "there"

  return (
    <div className="p-6">
      <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Welcome back, {firstName}</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          Here&apos;s what&apos;s happening with your social accounts.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {!planLoading && (
        <div className={`rounded-xl border p-4 flex items-center gap-4 flex-wrap ${
          usagePct >= 90
            ? "border-destructive/40 bg-destructive/5"
            : planName === "Free"
            ? "border-border bg-muted/30"
            : "border-primary/20 bg-primary/5"
        }`}>
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <Badge className={`${planColorClass} border-0 shrink-0`}>
              {planName === "Team" ? <Crown className="size-3 mr-1" /> : <PlugZap className="size-3 mr-1" />}
              {planName}
            </Badge>
            <div className="flex-1 min-w-0">
              <div className="flex justify-between text-xs text-muted-foreground mb-1">
                <span>Posts this month</span>
                <span className={usagePct >= 90 ? "text-destructive font-medium" : ""}>
                  {postsUsed} / {postLimit === 999999 ? "∞" : postLimit}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-border overflow-hidden w-full max-w-xs">
                <div
                  className={`h-full rounded-full transition-all ${
                    usagePct >= 90 ? "bg-destructive" : usagePct >= 70 ? "bg-orange-500" : "bg-primary"
                  }`}
                  style={{ width: `${usagePct}%` }}
                />
              </div>
            </div>
          </div>
          {planName === "Free" && (
            <Button size="sm" variant="outline" asChild className="shrink-0">
              <Link href="/dashboard/billing">
                <Crown className="size-3.5" />
                Upgrade
              </Link>
            </Button>
          )}
          {usagePct >= 90 && planName !== "Team" && (
            <Button size="sm" asChild className="shrink-0">
              <Link href="/dashboard/billing">Upgrade now</Link>
            </Button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {PLAYBOOKS.map((pb) => (
          <Link key={pb.id} href={pb.href} className="group">
            <div className="rounded-xl border p-4 flex items-center gap-3 transition-all hover:border-primary/40 hover:bg-primary/5 bg-card">
              <div className={`rounded-lg p-2 ${pb.bg} shrink-0`}>
                <span className={pb.color}>{pb.icon}</span>
              </div>
              <div className="min-w-0">
                <p className="font-medium text-sm group-hover:text-primary transition-colors">{pb.label}</p>
                <p className="text-xs text-muted-foreground truncate">{pb.description}</p>
              </div>
              <ArrowRight className="size-3.5 text-muted-foreground ml-auto shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, idx) => (
          <Card key={stat.name} className={`relative overflow-hidden border-l-2 ${idx % 2 === 0 ? "border-l-[#1A2B6B]" : "border-l-[#D0001B]"}`}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">{stat.name}</CardTitle>
              <div className={`rounded-lg p-1.5 ${stat.bg}`}>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <>
                  <div className="h-8 w-16 rounded bg-muted animate-pulse mb-1" />
                  <div className="h-3 w-24 rounded bg-muted animate-pulse" />
                </>
              ) : (
                <>
                  <div className="text-2xl font-bold">
                    {typeof stat.value === "number" ? formatCompactNumber(stat.value) : stat.value}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{stat.change}</p>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Posts</CardTitle>
              <CardDescription>Your latest and upcoming content</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/dashboard/composer">
                <ArrowRight className="size-3.5" />
                New post
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentPostsLoading ? (
              <div className="space-y-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-16 rounded-lg border bg-muted animate-pulse" />
                ))}
              </div>
            ) : recentPosts.length > 0 ? (
              <div className="space-y-3">
                {recentPosts.map((post) => {
                  const dateStr = post.publishedAt ?? post.scheduledAt ?? post.createdAt
                  return (
                    <div key={post.id} className="flex items-start gap-3 rounded-lg border p-3">
                      <PlatformIcon platform={post.platform} size={36} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <Badge
                            variant={post.status === "published" ? "default" : "secondary"}
                            className="text-[10px] px-1.5 py-0"
                          >
                            {post.status}
                          </Badge>
                          <span className="text-xs text-muted-foreground capitalize">{post.platform}</span>
                        </div>
                        <p className="text-sm line-clamp-2">{post.content || <span className="italic text-muted-foreground">No caption</span>}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {post.status === "scheduled"
                            ? `Scheduled for ${new Date(dateStr).toLocaleString()}`
                            : `Published ${new Date(dateStr).toLocaleString()}`}
                        </p>
                        {post.status === "published" && post.stats && (
                          <div className="flex items-center gap-3 mt-1.5">
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Heart className="h-3 w-3 text-pink-500" />
                              {formatCompactNumber(post.stats.likes)}
                            </span>
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <MessageSquare className="h-3 w-3 text-blue-500" />
                              {formatCompactNumber(post.stats.comments)}
                            </span>
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Share2 className="h-3 w-3 text-green-500" />
                              {formatCompactNumber(post.stats.shares)}
                            </span>
                            {post.stats.reach > 0 && (
                              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                                <Eye className="h-3 w-3 text-orange-500" />
                                {formatCompactNumber(post.stats.reach)}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : livePosts.length > 0 ? (
              <div className="space-y-3">
                {livePosts.map((post) => (
                  <div key={post.id} className="flex items-start gap-3 rounded-lg border p-3">
                    <PlatformIcon platform={post.platform as Parameters<typeof PlatformIcon>[0]["platform"]} size={36} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <Badge variant="default" className="text-[10px] px-1.5 py-0">published</Badge>
                        <span className="text-xs text-muted-foreground capitalize">{post.platform}</span>
                      </div>
                      <p className="text-sm line-clamp-2">
                        {post.content || <span className="italic text-muted-foreground">No caption</span>}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Published {new Date(post.publishedAt).toLocaleString()}
                      </p>
                      {(post.likes > 0 || post.comments > 0 || post.shares > 0) && (
                        <div className="flex items-center gap-3 mt-1.5">
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Heart className="h-3 w-3 text-pink-500" />
                            {formatCompactNumber(post.likes)}
                          </span>
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <MessageSquare className="h-3 w-3 text-blue-500" />
                            {formatCompactNumber(post.comments)}
                          </span>
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Share2 className="h-3 w-3 text-green-500" />
                            {formatCompactNumber(post.shares)}
                          </span>
                          {post.reach > 0 && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Eye className="h-3 w-3 text-orange-500" />
                              {formatCompactNumber(post.reach)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-10">
                <p className="text-sm text-muted-foreground mb-3">No posts yet.</p>
                <Button asChild size="sm" variant="outline">
                  <Link href="/dashboard/composer">Create your first post</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Accounts</CardTitle>
              <CardDescription>Connected platforms</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/dashboard/accounts">
                <ArrowRight className="size-3.5" />
                Manage
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {accountsLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-14 rounded-lg border bg-muted animate-pulse" />
                ))}
              </div>
            ) : accounts.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm text-muted-foreground mb-3">No accounts connected yet.</p>
                <Button asChild size="sm" variant="outline">
                  <Link href="/dashboard/accounts">Connect account</Link>
                </Button>
              </div>
            ) : (
                  <div className="space-y-2">
                {accounts.map((account) => (
                  <div key={account.id} className="flex items-center gap-3 rounded-lg border p-3">
                    <PlatformIcon platform={account.platform} size={36} />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{account.displayName}</p>
                      <p className="text-xs text-muted-foreground truncate">
                        {formatCompactNumber(account.followersCount ?? 0)} followers
                      </p>
                    </div>
                    {account.connectionStatus === "error" ? (
                      <Badge variant="destructive" className="shrink-0 text-[10px]">Error</Badge>
                    ) : (
                      <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20 shrink-0 text-[10px]">
                        Active
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <TemplatePicker
        open={templateOpen}
        onClose={() => setTemplateOpen(false)}
        accountsByPlatform={Object.fromEntries(
          accounts
            .filter((a) => a.connectionStatus === "connected")
            .reduce<Map<string, string>>((m, a) => { if (!m.has(a.platform)) m.set(a.platform, a.accountId); return m }, new Map())
        )}
      />
      </div>
    </div>
  )
}
