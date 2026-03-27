"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Copy, Eye, EyeOff } from "lucide-react"

interface InstagramAccount {
  id: string
  accountId: string
  username: string
  displayName: string
  followersCount: number
  connectionStatus: string
  connectedAt: string
  accessTokenPreview: string
  fullAccessToken: string
  instagramUserId: string
  testInstructions: {
    accessToken: string
    igUserId: string
    howToUse: string
  }
}

export default function InstagramTokensPage() {
  const [accounts, setAccounts] = useState<InstagramAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [showTokens, setShowTokens] = useState<{[key: string]: boolean}>({})
  const [copiedField, setCopiedField] = useState<string>("")

  useEffect(() => {
    fetchAccounts()
  }, [])

  const fetchAccounts = async () => {
    try {
      const response = await fetch("/api/v1/accounts/instagram-tokens", {
        credentials: "include"
      })
      const data = await response.json()
      if (data.accounts) {
        setAccounts(data.accounts)
      }
    } catch (error) {
      console.error("Error fetching accounts:", error)
    } finally {
      setLoading(false)
    }
  }

  const copyToClipboard = async (text: string, fieldName: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedField(fieldName)
      setTimeout(() => setCopiedField(""), 2000)
    } catch (error) {
      console.error("Failed to copy:", error)
    }
  }

  const toggleShowToken = (accountId: string) => {
    setShowTokens(prev => ({
      ...prev,
      [accountId]: !prev[accountId]
    }))
  }

  if (loading) {
    return (
      <div className="container mx-auto p-6 max-w-4xl">
        <div className="text-center">Loading Instagram accounts...</div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Instagram Account Tokens</h1>
        <p className="text-muted-foreground">
          Get access tokens and account IDs for Facebook App Review testing
        </p>
      </div>

      <Card className="mb-6 bg-blue-50 border-blue-200">
        <CardHeader>
          <CardTitle className="text-blue-800">Instructions</CardTitle>
        </CardHeader>
        <CardContent className="text-blue-700">
          <ol className="list-decimal list-inside space-y-1 text-sm">
            <li>Find your Instagram account below</li>
            <li>Click &quot;Show Token&quot; to reveal the access token</li>
            <li>Copy both the <strong>Access Token</strong> and <strong>Instagram User ID</strong></li>
            <li>Go to <a href="/test/instagram-review" className="underline font-medium">/test/instagram-review</a></li>
            <li>Paste these values and run the tests for Facebook App Review</li>
          </ol>
        </CardContent>
      </Card>

      {accounts.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center">
            <p className="text-muted-foreground">No Instagram accounts connected.</p>
            <p className="text-sm text-muted-foreground mt-2">
              Go to <a href="/dashboard/accounts" className="underline">Dashboard → Accounts</a> to connect Instagram.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {accounts.map((account) => (
            <Card key={account.id}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="text-lg">{account.displayName}</CardTitle>
                    <p className="text-sm text-muted-foreground">{account.username}</p>
                  </div>
                  <Badge variant={account.connectionStatus === 'connected' ? 'default' : 'secondary'}>
                    {account.connectionStatus}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Instagram User ID</label>
                      <div className="flex items-center gap-2 mt-1">
                        <code className="bg-muted px-2 py-1 rounded text-sm flex-1">
                          {account.instagramUserId}
                        </code>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => copyToClipboard(account.instagramUserId, `userId-${account.id}`)}
                        >
                          <Copy className="h-4 w-4" />
                          {copiedField === `userId-${account.id}` ? "Copied!" : "Copy"}
                        </Button>
                      </div>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-muted-foreground">Access Token</label>
                      <div className="flex items-center gap-2 mt-1">
                        <code className="bg-muted px-2 py-1 rounded text-sm flex-1 truncate">
                          {showTokens[account.id] ? account.fullAccessToken : account.accessTokenPreview}
                        </code>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => toggleShowToken(account.id)}
                        >
                          {showTokens[account.id] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          {showTokens[account.id] ? "Hide" : "Show"}
                        </Button>
                        {showTokens[account.id] && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => copyToClipboard(account.fullAccessToken, `token-${account.id}`)}
                          >
                            <Copy className="h-4 w-4" />
                            {copiedField === `token-${account.id}` ? "Copied!" : "Copy"}
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 text-sm text-muted-foreground">
                    <div><strong>Followers:</strong> {account.followersCount.toLocaleString()}</div>
                    <div><strong>Connected:</strong> {new Date(account.connectedAt).toLocaleDateString()}</div>
                    <div><strong>Account ID:</strong> {account.accountId}</div>
                  </div>
                </div>

                <div className="pt-4 border-t">
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => {
                        copyToClipboard(account.fullAccessToken, `quick-token-${account.id}`)
                      }}
                    >
                      Copy Token for Testing
                    </Button>
                    <Button
                      size="sm" 
                      variant="outline"
                      onClick={() => {
                        copyToClipboard(account.instagramUserId, `quick-id-${account.id}`)
                      }}
                    >
                      Copy User ID
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => window.open("/test/instagram-review", "_blank")}
                    >
                      Open Test Page
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card className="mt-8 bg-yellow-50 border-yellow-200">
        <CardHeader>
          <CardTitle className="text-yellow-800">Security Note</CardTitle>
        </CardHeader>
        <CardContent className="text-yellow-700 text-sm">
          <p>
            <strong>⚠️ Important:</strong> Access tokens are sensitive credentials. Only use them for Facebook App Review testing. 
            Do not share these tokens or use them in production code without proper security measures.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}