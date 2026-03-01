"use client"

import { useState, useEffect, Suspense } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Plus, Trash2, RefreshCw, CheckCircle2, XCircle, AlertCircle } from "lucide-react"
import { formatCompactNumber } from "@/utils/formatting"
import { useAccounts } from "@/contexts/AccountsContext"
import { ConnectAccountModal } from "@/components/connect-account-modal"
import { PlatformIcon } from "@/components/icons/platform-icons"
import type { Platform, SocialAccount } from "@/types/social"
import { useSearchParams } from "next/navigation"

const platformInfo: Record<Platform, { name: string }> = {
  facebook:  { name: "Facebook" },
  instagram: { name: "Instagram" },
  tiktok:    { name: "TikTok" },
  whatsapp:  { name: "WhatsApp" },
  youtube:   { name: "YouTube" },
}

function AccountsContent() {
  const { accounts, removeAccount, refresh } = useAccounts()
  const searchParams = useSearchParams()
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false)
  const [selectedPlatform, setSelectedPlatform] = useState<Platform | undefined>(undefined)
  const [syncingAccountId, setSyncingAccountId] = useState<string | null>(null)
  const [removingAccountId, setRemovingAccountId] = useState<string | null>(null)
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null)

  useEffect(() => {
    const success = searchParams.get("success")
    const error = searchParams.get("error")
    const message = searchParams.get("message")

    if (success === "true") {
      refresh().then(() => {
        setNotification({ type: "success", message: "Account connected successfully!" })
        setTimeout(() => setNotification(null), 5000)
      })
      window.history.replaceState({}, "", "/dashboard/accounts")
    } else if (error) {
      setNotification({ type: "error", message: message || `Failed to connect: ${error}` })
      window.history.replaceState({}, "", "/dashboard/accounts")
      setTimeout(() => setNotification(null), 5000)
    }
  }, [searchParams, refresh])

  const handleConnectClick = (platform?: Platform) => {
    setSelectedPlatform(platform)
    setIsConnectModalOpen(true)
  }

  const handleDisconnect = async (accountId: string) => {
    if (!confirm("Are you sure you want to disconnect this account?")) return
    setRemovingAccountId(accountId)
    try {
      await removeAccount(accountId)
    } catch {
      setNotification({ type: "error", message: "Failed to disconnect account. Please try again." })
    } finally {
      setRemovingAccountId(null)
    }
  }

  const handleSync = async (accountId: string) => {
    setSyncingAccountId(accountId)
    await refresh()
    setSyncingAccountId(null)
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "connected":
        return (
          <Badge variant="outline" className="border-primary/40 text-primary bg-primary/10">
            <CheckCircle2 className="mr-1 h-3 w-3" />
            Connected
          </Badge>
        )
      case "error":
        return (
          <Badge variant="outline" className="border-destructive/40 text-destructive bg-destructive/10">
            <XCircle className="mr-1 h-3 w-3" />
            Error
          </Badge>
        )
      case "testing":
        return (
          <Badge variant="outline" className="border-border text-muted-foreground bg-muted/50">
            <AlertCircle className="mr-1 h-3 w-3" />
            Testing
          </Badge>
        )
      default:
        return (
          <Badge variant="secondary">
            Disconnected
          </Badge>
        )
    }
  }

  return (
    <div className="p-6 space-y-6">
      {notification && (
        <div
          className={`rounded-lg border p-4 ${
            notification.type === "success"
              ? "border-primary/30 bg-primary/10"
              : "border-destructive/30 bg-destructive/10"
          }`}
        >
          <div className="flex items-start gap-3">
            {notification.type === "success" ? (
              <CheckCircle2 className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <p className="text-sm font-medium">
                {notification.type === "success" ? "Success" : "Error"}
              </p>
              <p className="text-sm text-muted-foreground mt-1">{notification.message}</p>
            </div>
            <button
              onClick={() => setNotification(null)}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <XCircle className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Connected Accounts</h1>
          <p className="text-muted-foreground mt-1">Manage your social media account connections</p>
        </div>
        <Button onClick={() => handleConnectClick()}>
          <Plus className="mr-2 h-4 w-4" />
          Connect Account
        </Button>
      </div>

      {accounts.length > 0 ? (
        <div className="grid gap-4">
          {accounts.map((account: SocialAccount) => (
            <Card key={account.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <PlatformIcon platform={account.platform} size={56} className="rounded-xl" />
                    <div>
                      <CardTitle>{account.displayName}</CardTitle>
                      <CardDescription className="capitalize">
                        {platformInfo[account.platform]?.name ?? account.platform} · {account.username}
                      </CardDescription>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {getStatusBadge(account.connectionStatus)}
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handleSync(account.accountId)}
                      disabled={syncingAccountId === account.accountId}
                      title="Sync account"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${syncingAccountId === account.accountId ? "animate-spin" : ""}`}
                      />
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handleDisconnect(account.accountId)}
                      disabled={removingAccountId === account.accountId}
                      title="Disconnect account"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Platform</p>
                    <p className="font-semibold capitalize">{platformInfo[account.platform]?.name ?? account.platform}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Followers</p>
                    <p className="font-semibold">{formatCompactNumber(account.followersCount)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Last Synced</p>
                    <p className="font-semibold">
                      {account.lastSyncedAt
                        ? new Date(account.lastSyncedAt).toLocaleDateString()
                        : "Never"}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center mb-4">
              <Plus className="h-7 w-7 text-muted-foreground" />
            </div>
            <p className="font-medium mb-1">No accounts connected yet</p>
            <p className="text-sm text-muted-foreground mb-5">
              Connect a social account to start scheduling posts
            </p>
            <Button onClick={() => handleConnectClick()}>
              <Plus className="mr-2 h-4 w-4" />
              Connect Your First Account
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Available Platforms</CardTitle>
          <CardDescription>
            Connect multiple accounts from each platform to expand your reach
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-4">
            {(Object.entries(platformInfo) as [Platform, { name: string }][]).map(([platform, info]) => {
              const connectedCount = accounts.filter((acc) => acc.platform === platform).length
              const isActive = platform === "facebook" || platform === "instagram" || platform === "tiktok" || platform === "youtube"

              return (
                <div
                  key={platform}
                  className="flex flex-col items-center gap-3 rounded-lg border p-6 text-center"
                >
                  <PlatformIcon platform={platform} size={56} className="rounded-xl" />
                  <div>
                    <p className="font-semibold">{info.name}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {!isActive
                        ? "Coming soon"
                        : connectedCount > 0
                        ? `${connectedCount} account${connectedCount > 1 ? "s" : ""} connected`
                        : "Not connected"}
                    </p>
                  </div>
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => handleConnectClick(platform)}
                    className="w-full"
                    disabled={!isActive}
                  >
                    <Plus className="mr-2 h-3 w-3" />
                    {!isActive ? "Coming Soon" : connectedCount > 0 ? "Add Another" : "Connect"}
                  </Button>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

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
    <Suspense fallback={<div className="p-8 text-muted-foreground">Loading...</div>}>
      <AccountsContent />
    </Suspense>
  )
}
