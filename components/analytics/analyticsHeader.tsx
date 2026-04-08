"use client"

import { Button } from "@/components/ui/button"
import { RefreshCw, Download, Printer } from "lucide-react"
import { PlatformIcon } from "@/components/icons/platform-icons"
import type { TopPost } from "@/types/analytics"

interface AnalyticsHeaderProps {
  selectedAccount?: {
    displayName: string
    platform: string
  } | null
  isSyncing: boolean
  isLoading: boolean
  hasData: boolean
  onRefresh: () => void
  onExport: (posts: TopPost[]) => void
  topPosts: TopPost[]
}

export function AnalyticsHeader({
  selectedAccount,
  isSyncing,
  isLoading,
  hasData,
  onRefresh,
  onExport,
  topPosts,
}: AnalyticsHeaderProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
          {selectedAccount ? (
            <p className="text-sm text-muted-foreground mt-0.5">
              <span className="flex items-center gap-2">
                {selectedAccount.platform && <PlatformIcon platform={selectedAccount.platform} size={16} />}
                <span>{selectedAccount.displayName}</span>
              </span>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground mt-0.5">Track performance across your connected accounts</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasData && topPosts.length > 0 && (
            <>
              <Button variant="outline" size="sm" onClick={() => onExport(topPosts)}>
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Export CSV
              </Button>
              <Button variant="outline" size="sm" onClick={() => typeof window !== "undefined" && window.print()}>
                <Printer className="mr-1.5 h-3.5 w-3.5" />
                Print
              </Button>
            </>
          )}

          <Button variant="outline" size="sm" onClick={onRefresh} disabled={isLoading || isSyncing}>
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isSyncing || isLoading ? "animate-spin" : ""}`} />
            {isSyncing ? "Syncing…" : "Sync & Refresh"}
          </Button>
        </div>
      </div>
    </div>
  )
}
