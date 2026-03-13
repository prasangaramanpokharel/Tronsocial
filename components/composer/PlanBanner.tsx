"use client"

import { AlertTriangle, PlugZap } from "lucide-react"

interface PlanBannerProps {
  planName: string
  postsUsed: number
  postLimit: number
  limitReached: boolean
  limitPct: number
  onUpgrade: () => void
}

export function PlanBanner({ planName, postsUsed, postLimit, limitReached, limitPct, onUpgrade }: PlanBannerProps) {
  return (
    <div className={`shrink-0 px-6 py-2.5 flex items-center gap-3 text-xs border-b ${
      limitReached
        ? "bg-red-500/10 border-red-500/20"
        : limitPct >= 80
        ? "bg-amber-500/10 border-amber-500/20"
        : "bg-blue-500/5 border-blue-500/10"
    }`}>
      {limitReached
        ? <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-500" />
        : <PlugZap className="h-3.5 w-3.5 shrink-0 text-blue-500" />
      }
      <span className={limitReached ? "text-red-600 font-medium" : "text-muted-foreground"}>
        {planName} Plan · {postsUsed}/{postLimit} posts used this month
      </span>
      <div className="flex-1 max-w-[80px] h-1 rounded-full bg-border overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            limitReached ? "bg-red-500" : limitPct >= 80 ? "bg-amber-500" : "bg-blue-500"
          }`}
          style={{ width: `${limitPct}%` }}
        />
      </div>
      <button
        onClick={onUpgrade}
        className="ml-auto text-blue-600 font-semibold hover:underline underline-offset-2 shrink-0"
      >
        Upgrade →
      </button>
    </div>
  )
}
