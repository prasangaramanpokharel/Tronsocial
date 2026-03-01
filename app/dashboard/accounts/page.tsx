"use client"

import { useState, useEffect, Suspense, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Plus, Trash2, RefreshCw, CheckCircle2, XCircle, AlertCircle } from "lucide-react"
import { formatCompactNumber } from "@/utils/formatting"
import { useAccounts } from "@/contexts/AccountsContext"
import { ConnectAccountModal } from "@/components/connect-account-modal"
import { disconnectSocialAccount } from "@/services/api/social-api"
import type { Platform, SocialAccount } from "@/types/social"
import { useSearchParams } from "next/navigation"

const platformInfo = {
  facebook: {
    name: "Facebook",
    color: "bg-blue-500",
    textColor: "text-blue-600",
  },
  instagram: {
    name: "Instagram",
    color: "bg-pink-500",
    textColor: "text-pink-600",
  },
  tiktok: {
    name: "TikTok",
    color: "bg-black dark:bg-white",
    textColor: "text-black dark:text-white",
  },
  youtube: {
    name: "YouTube",
    color: "bg-red-600",
    textColor: "text-red-600",
  },
}

function AccountsContent() {
  const { accounts, removeAccount, addAccount } = useAccounts()
  const searchParams = useSearchParams()
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false)
  const [selectedPlatform, setSelectedPlatform] = useState<Platform | undefined>(undefined)
  const [syncingAccountId, setSyncingAccountId] = useState<string | null>(null)
  const [notification, setNotification] = useState<{ type: "success" | "error"; message: string } | null>(null)

  // Use a ref to track if we've already processed this OAuth callback
  // This prevents the effect from adding duplicate accounts
  const oauthProcessedRef = useRef(false)

  // Handle OAuth callback
  useEffect(() => {
    const success = searchParams.get("success")
    const error = searchParams.get("error")
    const data = searchParams.get("data")
    const message = searchParams.get("message")

    // Only process if we have callback parameters AND haven't processed them yet
    if (!success && !error) {
      return
    }

    // **CRITICAL**: Prevent processing the same OAuth callback twice
    // This flag ensures the effect body only runs once per redirect
    if (oauthProcessedRef.current) {
      return
    }
    oauthProcessedRef.current = true

    if (success === "true" && data) {
      try {
        const accountData = JSON.parse(decodeURIComponent(data))
        
        // Handle Facebook Pages - add each page as a separate account
        if (accountData.platform === "facebook" && accountData.pages) {
          accountData.pages.forEach((page: any) => {
            const newAccount: SocialAccount = {
              id: `fb_page_${page.id}`,
              accountId: `facebook_${page.id}`,
              platform: "facebook",
              username: `@${page.name.toLowerCase().replace(/\s+/g, "")}`,
              displayName: page.name,
              avatarUrl: page.picture?.data?.url,
              followersCount: page.followers_count || 0,
              connectionStatus: "connected",
              accessToken: page.access_token,
              connectedAt: new Date(),
              lastSyncedAt: new Date(),
            }
            addAccount(newAccount)
          })
          
          setNotification({
            type: "success",
            message: `Successfully connected ${accountData.pages.length} Facebook Page${accountData.pages.length > 1 ? "s" : ""}!`,
          })
        }

        // Handle YouTube channel
        if (accountData.platform === "youtube" && accountData.channelId) {
          const newAccount: SocialAccount = {
            id: `yt_channel_${accountData.channelId}`,
            accountId: `youtube_${accountData.channelId}`,
            platform: "youtube",
            username: accountData.channelHandle || `@${accountData.channelId}`,
            displayName: accountData.channelTitle,
            avatarUrl: accountData.avatarUrl || undefined,
            followersCount: accountData.subscriberCount || 0,
            connectionStatus: "connected",
            accessToken: accountData.accessToken,
            refreshToken: accountData.refreshToken || undefined,
            tokenExpiresAt: accountData.tokenExpiresAt ? new Date(accountData.tokenExpiresAt) : undefined,
            connectedAt: new Date(),
            lastSyncedAt: new Date(),
          }
          addAccount(newAccount)

          setNotification({
            type: "success",
            message: `Successfully connected YouTube channel: ${accountData.channelTitle}!`,
          })
        }

        // Handle Instagram Business / Creator accounts
        if (accountData.platform === "instagram" && accountData.accounts?.length > 0) {
          accountData.accounts.forEach((igAcc: any) => {
            const newAccount: SocialAccount = {
              id: `ig_${igAcc.igUserId}`,
              accountId: `instagram_${igAcc.igUserId}`,
              platform: "instagram",
              username: `@${igAcc.username}`,
              displayName: igAcc.displayName,
              avatarUrl: igAcc.avatarUrl || undefined,
              followersCount: igAcc.followersCount || 0,
              connectionStatus: "connected",
              // Instagram Graph API calls use the linked Page's access token
              accessToken: igAcc.pageAccessToken,
              connectedAt: new Date(),
              lastSyncedAt: new Date(),
            }
            addAccount(newAccount)
          })

          setNotification({
            type: "success",
            message: `Successfully connected ${accountData.accounts.length} Instagram account${accountData.accounts.length > 1 ? "s" : ""}!`,
          })
        }
        
        // Clear notification after 5 seconds
        const notificationTimer = setTimeout(() => setNotification(null), 5000)
        return () => clearTimeout(notificationTimer)
      } catch (err) {
        console.error("Failed to parse account data:", err)
        setNotification({
          type: "error",
          message: "Failed to process account data",
        })
        
        const notificationTimer = setTimeout(() => setNotification(null), 5000)
        return () => clearTimeout(notificationTimer)
      }
    } else if (error) {
      setNotification({
        type: "error",
        message: message || `Failed to connect: ${error}`,
      })
      
      const notificationTimer = setTimeout(() => setNotification(null), 5000)
      return () => clearTimeout(notificationTimer)
    }

    // Clean up URL parameters after processing
    window.history.replaceState({}, "", "/dashboard/accounts")
  }, [searchParams, addAccount])

  const handleConnectClick = (platform?: Platform) => {
    setSelectedPlatform(platform)
    setIsConnectModalOpen(true)
  }

  const handleDisconnect = async (accountId: string) => {
    if (!confirm("Are you sure you want to disconnect this account?")) {
      return
    }

    try {
      await disconnectSocialAccount(accountId)
      removeAccount(accountId)
    } catch (error) {
      console.error("Failed to disconnect account:", error)
      alert("Failed to disconnect account. Please try again.")
    }
  }

  const handleSync = async (accountId: string) => {
    setSyncingAccountId(accountId)
    try {
      // TODO: Implement actual sync logic
      await new Promise(resolve => setTimeout(resolve, 1000))
      console.log(`Synced account ${accountId}`)
    } catch (error) {
      console.error("Failed to sync account:", error)
      alert("Failed to sync account. Please try again.")
    } finally {
      setSyncingAccountId(null)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "connected":
        return (
          <Badge variant="outline" className="bg-green-500/10 text-green-600">
            <CheckCircle2 className="mr-1 h-3 w-3" />
            Connected
          </Badge>
        )
      case "error":
        return (
          <Badge variant="outline" className="bg-red-500/10 text-red-600">
            <XCircle className="mr-1 h-3 w-3" />
            Error
          </Badge>
        )
      case "testing":
        return (
          <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600">
            <AlertCircle className="mr-1 h-3 w-3" />
            Testing
          </Badge>
        )
      default:
        return (
          <Badge variant="outline" className="bg-gray-500/10 text-gray-600">
            Disconnected
          </Badge>
        )
    }
  }

  return (
    <div className="space-y-6">
      {/* Notification */}
      {notification && (
        <div
          className={`rounded-lg border p-4 ${
            notification.type === "success"
              ? "border-green-500 bg-green-500/10"
              : "border-red-500 bg-red-500/10"
          }`}
        >
          <div className="flex items-start gap-3">
            {notification.type === "success" ? (
              <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <p className="text-sm font-medium">
                {notification.type === "success" ? "Success" : "Error"}
              </p>
              <p className="text-sm text-muted-foreground mt-1">{notification.message}</p>
            </div>
            <button
              onClick={() => setNotification(null)}
              aria-label="Dismiss notification"
              className="text-muted-foreground hover:text-foreground"
            >
              <XCircle className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Connected Accounts</h1>
          <p className="text-muted-foreground mt-1">
            Manage your social media account connections
          </p>
        </div>
        
        <Button onClick={() => handleConnectClick()}>
          <Plus className="mr-2 h-4 w-4" />
          Connect Account
        </Button>
      </div>

      {/* Connected Accounts */}
      {accounts.length > 0 ? (
        <div className="grid gap-4">
          {accounts.map((account) => (
            <Card key={account.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`h-16 w-16 rounded-xl ${platformInfo[account.platform].color} flex items-center justify-center`}>
                      <span className="text-white text-xl font-bold uppercase">
                        {account.platform.slice(0, 2)}
                      </span>
                    </div>
                    
                    <div>
                      <CardTitle>{account.displayName}</CardTitle>
                      <CardDescription>{account.username}</CardDescription>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {getStatusBadge(account.connectionStatus)}
                    
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handleSync(account.accountId)}
                      disabled={syncingAccountId === account.accountId}
                    >
                      <RefreshCw className={`h-4 w-4 ${syncingAccountId === account.accountId ? 'animate-spin' : ''}`} />
                    </Button>
                    
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => handleDisconnect(account.accountId)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              
              <CardContent>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Platform</p>
                    <p className="text-lg font-semibold capitalize">
                      {platformInfo[account.platform].name}
                    </p>
                  </div>
                  
                  <div>
                    <p className="text-sm text-muted-foreground">Followers</p>
                    <p className="text-lg font-semibold">
                      {formatCompactNumber(account.followersCount)}
                    </p>
                  </div>
                  
                  <div>
                    <p className="text-sm text-muted-foreground">Last Synced</p>
                    <p className="text-lg font-semibold">
                      {account.lastSyncedAt ? new Date(account.lastSyncedAt).toLocaleTimeString() : 'Never'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <p className="text-muted-foreground mb-4">No accounts connected yet</p>
            <Button onClick={() => handleConnectClick()}>
              <Plus className="mr-2 h-4 w-4" />
              Connect Your First Account
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Available Platforms */}
      <Card>
        <CardHeader>
          <CardTitle>Available Platforms</CardTitle>
          <CardDescription>
            Connect multiple accounts from each platform to expand your reach
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            {Object.entries(platformInfo).map(([platform, info]) => {
              const platformAccounts = accounts.filter(acc => acc.platform === platform)
              const connectedCount = platformAccounts.length
              
              return (
                <div
                  key={platform}
                  className="flex flex-col items-center gap-3 rounded-lg border p-6 text-center"
                >
                  <div className={`h-16 w-16 rounded-xl ${info.color} flex items-center justify-center`}>
                    <span className="text-white text-xl font-bold uppercase">
                      {platform.slice(0, 2)}
                    </span>
                  </div>
                  
                  <div>
                    <p className="font-semibold">{info.name}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {connectedCount > 0 ? `${connectedCount} account${connectedCount > 1 ? 's' : ''} connected` : "Not connected"}
                    </p>
                  </div>
                  
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => handleConnectClick(platform as Platform)}
                    className="w-full"
                  >
                    <Plus className="mr-2 h-3 w-3" />
                    {connectedCount > 0 ? "Add Another" : "Connect"}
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
    <Suspense fallback={<div className="p-8">Loading...</div>}>
      <AccountsContent />
    </Suspense>
  )
}
