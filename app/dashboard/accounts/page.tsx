"use client"

import { useState, useEffect, Suspense, useRef } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Plus, RefreshCw, CheckCircle2, XCircle, Unplug } from "lucide-react"
import { formatCompactNumber } from "@/utils/formatting"
import { useAccounts } from "@/contexts/AccountsContext"
import { ConnectAccountModal } from "@/components/connect-account-modal"
import { disconnectSocialAccount } from "@/services/api/social-api"
import type { Platform } from "@/types/social"
import { useSearchParams } from "next/navigation"
import { PlatformIcon } from "@/components/icons/platform-icons"

const platformInfo: Record<Platform, { name: string }> = {
  facebook: { name: "Facebook" },
  instagram: { name: "Instagram" },
  tiktok: { name: "TikTok" },
  youtube: { name: "YouTube" },
}

function AccountsContent() {
  const { accounts, removeAccount, refreshAccounts } = useAccounts()
  const searchParams = useSearchParams()
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false)
  const [selectedPlatform, setSelectedPlatform] = useState<Platform | undefined>(undefined)
  const [syncingAccountId, setSyncingAccountId] = useState<string | null>(null)
  const [notification, setNotification] = useState<{
    type: "success" | "error"
    message: string
  } | null>(null)

  const oauthProcessedRef = useRef(false)

  // Handle OAuth redirect result — accounts are already saved to DB by the callback route,
  // so we just refresh from DB and show a notification.
  useEffect(() => {
    const success = searchParams.get("success")
    const error = searchParams.get("error")
    const message = searchParams.get("message")

    if (!success && !error) return
    if (oauthProcessedRef.current) return
    oauthProcessedRef.current = true

    if (success === "true") {
      refreshAccounts().then(() => {
        setNotification({ type: "success", message: "Account connected successfully!" })
        const t = setTimeout(() => setNotification(null), 5000)
        return () => clearTimeout(t)
      })
    } else if (error) {
      setNotification({ type: "error", message: message || `Failed to connect: ${error}` })
      const t = setTimeout(() => setNotification(null), 5000)
      return () => clearTimeout(t)
    }

    window.history.replaceState({}, "", "/dashboard/accounts")
  }, [searchParams, refreshAccounts])

  const handleConnectClick = (platform?: Platform) => {
    setSelectedPlatform(platform)
    setIsConnectModalOpen(true)
  }

  const handleDisconnect = async (accountId: string) => {
    if (!confirm("Are you sure you want to disconnect this account?")) return
    try {
      await disconnectSocialAccount(accountId)
      removeAccount(accountId)
    } catch {
      alert("Failed to disconnect account. Please try again.")
    }
  }

  const handleSync = async (accountId: string) => {
    setSyncingAccountId(accountId)
    try {
      await fetch("/api/v1/sync", { method: "POST", credentials: "include" })
      await refreshAccounts()
    } finally {
      setSyncingAccountId(null)
    }
  }

  // Group by platform
  const grouped = Object.entries(platformInfo).map(([platform, info]) => ({
    platform: platform as Platform,
    name: info.name,
    accounts: accounts.filter((a) => a.platform === platform),
  }))

  const hasAccounts = accounts.length > 0

  return (
    <div className="p-6 space-y-6">
      {/* Notification */}
      {notification && (
        <div
          className={`flex items-center gap-3 rounded-lg border p-3.5 text-sm ${
            notification.type === "success"
              ? "border-green-500/30 bg-green-500/10 text-green-700 dark:text-green-400"
              : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0" />
          )}
          <span className="flex-1">{notification.message}</span>
          <button onClick={() => setNotification(null)}>
            <XCircle className="h-4 w-4 opacity-60 hover:opacity-100" />
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Connected Accounts</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage your social media account connections
          </p>
        </div>
        <Button onClick={() => handleConnectClick()} className="gap-2 self-start">
          <Plus className="h-4 w-4" />
          Connect Account
        </Button>
      </div>

      {/* Available platforms grid */}
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
        {grouped.map(({ platform, name, accounts: platformAccounts }) => {
          const count = platformAccounts.length
          return (
            <Card
              key={platform}
              className="overflow-hidden cursor-pointer hover:border-primary/50 transition-colors group"
              onClick={() => handleConnectClick(platform)}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-3">
                  <PlatformIcon platform={platform} size={36} />
                  {count > 0 ? (
                    <Badge variant="secondary" className="text-xs h-5">
                      {count}
                    </Badge>
                  ) : (
                    <Plus className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  )}
                </div>
                <p className="text-sm font-semibold">{name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {count > 0
                    ? `${count} account${count > 1 ? "s" : ""} connected`
                    : "Click to connect"}
                </p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Connected accounts */}
      {!hasAccounts ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="flex gap-2 mb-4 opacity-30">
              {["facebook", "instagram", "youtube", "tiktok"].map((p) => (
                <PlatformIcon key={p} platform={p} size={32} />
              ))}
            </div>
            <p className="text-sm font-medium mb-1">No accounts connected yet</p>
            <p className="text-xs text-muted-foreground mb-4 text-center max-w-xs">
              Connect your social media accounts to start managing your presence from one place
            </p>
            <Button onClick={() => handleConnectClick()} variant="outline" size="sm">
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Connect Your First Account
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-muted-foreground">
            All Accounts ({accounts.length})
          </h2>
          {accounts.map((account) => {
            const status = account.connectionStatus
            return (
              <Card key={account.id} className="overflow-hidden">
                <CardContent className="p-4">
                  <div className="flex items-center gap-4">
                    <div className="relative shrink-0">
                      <PlatformIcon platform={account.platform} size={40} />
                      {account.avatarUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={account.avatarUrl}
                          alt={account.displayName}
                          className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full border-2 border-card object-cover"
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <p className="text-sm font-semibold truncate">{account.displayName}</p>
                        {status === "connected" && (
                          <Badge
                            variant="outline"
                            className="h-4 text-[10px] px-1.5 bg-green-500/10 text-green-600 border-green-500/20"
                          >
                            <span className="inline-block h-1.5 w-1.5 rounded-full bg-green-500 mr-1" />
                            Connected
                          </Badge>
                        )}
                        {status === "error" && (
                          <Badge variant="destructive" className="h-4 text-[10px] px-1.5">
                            Error
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">{account.username}</p>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right hidden sm:block">
                        <p className="text-sm font-semibold">
                          {formatCompactNumber(account.followersCount)}
                        </p>
                        <p className="text-xs text-muted-foreground">followers</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-foreground"
                          onClick={() => handleSync(account.accountId)}
                          disabled={syncingAccountId === account.accountId}
                          title="Sync"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${
                              syncingAccountId === account.accountId ? "animate-spin" : ""
                            }`}
                          />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => handleDisconnect(account.accountId)}
                          title="Disconnect"
                        >
                          <Unplug className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Last synced info */}
                  {account.lastSyncedAt && (
                    <p className="text-[10px] text-muted-foreground mt-2 pl-[56px]">
                      Last synced:{" "}
                      {new Date(account.lastSyncedAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <ConnectAccountModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        platform={selectedPlatform}
      />
    </div>
  )
}

export default function AccountsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-muted-foreground">Loading...</div>}>
      <AccountsContent />
    </Suspense>
  )
}
