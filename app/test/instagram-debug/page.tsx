"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { RefreshCw, AlertCircle, CheckCircle, Instagram } from "lucide-react"

interface DebugResult {
  account: {
    id: string
    username: string
    displayName: string
    pageId?: string
  }
  profile?: {
    success: boolean
    data?: {
      followersCount?: number
      [key: string]: unknown
    }
    error?: string
  }
  media?: {
    success: boolean
    mediaIds: string[]
    count: number
    error?: string
  }
  comments?: {
    tested: number
    results: Array<{
      commentsCount?: number
      error?: string
      [key: string]: unknown
    }>
  }
  error?: string
}

export default function InstagramDebugPage() {
  const [results, setResults] = useState<DebugResult[] | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const runDebugTests = async () => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/v1/test/instagram-debug", {
        credentials: "include"
      })
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}))
        throw new Error(errorData.error || `Request failed (${res.status})`)
      }
      
      const data = await res.json()
      setResults(data.accounts || [])
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to run debug tests")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-3">
              <Instagram className="h-8 w-8 text-pink-500" />
              Instagram Debug
            </h1>
            <p className="text-muted-foreground mt-1">
              Debug Instagram API connections and comment fetching
            </p>
          </div>
          <Button onClick={runDebugTests} disabled={isLoading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            Run Debug Tests
          </Button>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {results && (
          <div className="space-y-6">
            {results.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                  <Instagram className="h-12 w-12 text-muted-foreground mb-3" />
                  <p className="text-sm font-medium mb-1">No Instagram accounts found</p>
                  <p className="text-xs text-muted-foreground">
                    Connect an Instagram Business account to see debug information
                  </p>
                </CardContent>
              </Card>
            ) : (
              results.map((result, index) => (
                <Card key={index}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-3">
                      <Instagram className="h-5 w-5 text-pink-500" />
                      {result.account.displayName || result.account.username}
                      <Badge variant="outline" className="text-xs">
                        {result.account.id}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {result.error ? (
                      <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 text-destructive">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span className="text-sm">{result.error}</span>
                      </div>
                    ) : (
                      <div className="grid gap-4 md:grid-cols-3">
                        {/* Profile Test */}
                        <div className="p-3 rounded-lg border">
                          <div className="flex items-center gap-2 mb-2">
                            {result.profile?.success ? (
                              <CheckCircle className="h-4 w-4 text-green-500" />
                            ) : (
                              <AlertCircle className="h-4 w-4 text-red-500" />
                            )}
                            <span className="font-medium text-sm">Profile Access</span>
                          </div>
                          {result.profile?.success ? (
                            <div className="text-xs text-muted-foreground space-y-1">
                              <p>✓ Profile data accessible</p>
                              {result.profile.data?.followersCount !== undefined && (
                                <p>Followers: {result.profile.data.followersCount.toLocaleString()}</p>
                              )}
                            </div>
                          ) : (
                            <p className="text-xs text-red-600">{result.profile?.error || 'Failed'}</p>
                          )}
                        </div>

                        {/* Media Test */}
                        <div className="p-3 rounded-lg border">
                          <div className="flex items-center gap-2 mb-2">
                            {result.media?.success ? (
                              <CheckCircle className="h-4 w-4 text-green-500" />
                            ) : (
                              <AlertCircle className="h-4 w-4 text-red-500" />
                            )}
                            <span className="font-medium text-sm">Media Access</span>
                          </div>
                          {result.media?.success ? (
                            <div className="text-xs text-muted-foreground space-y-1">
                              <p>✓ {result.media.count} posts found</p>
                              {result.media.mediaIds.length > 0 && (
                                <p>Recent: {result.media.mediaIds.slice(0, 3).join(', ')}</p>
                              )}
                            </div>
                          ) : (
                            <p className="text-xs text-red-600">{result.media?.error || 'Failed'}</p>
                          )}
                        </div>

                        {/* Comments Test */}
                        <div className="p-3 rounded-lg border">
                          <div className="flex items-center gap-2 mb-2">
                            {result.comments?.results && result.comments.results.length > 0 ? (
                              <CheckCircle className="h-4 w-4 text-green-500" />
                            ) : (
                              <AlertCircle className="h-4 w-4 text-yellow-500" />
                            )}
                            <span className="font-medium text-sm">Comments</span>
                          </div>
                          <div className="text-xs text-muted-foreground space-y-1">
                            <p>Posts tested: {result.comments?.tested || 0}</p>
                            {result.comments?.results && result.comments.results.length > 0 ? (
                              <div>
                                {result.comments.results.map((commentResult, i) => (
                                  <div key={i} className="mt-1">
                                    {commentResult.error ? (
                                      <p className="text-red-600">Post {i + 1}: {commentResult.error}</p>
                                    ) : (
                                      <p className="text-green-600">
                                        Post {i + 1}: {commentResult.commentsCount || 0} comments
                                      </p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p>No comments found on recent posts</p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        )}

        {!results && !isLoading && (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <Instagram className="h-12 w-12 text-muted-foreground mb-3" />
              <p className="text-sm font-medium mb-1">Instagram Debug Tests</p>
              <p className="text-xs text-muted-foreground mb-4">
                Click &quot;Run Debug Tests&quot; to check your Instagram API connections
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}