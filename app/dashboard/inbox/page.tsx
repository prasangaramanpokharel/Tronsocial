"use client"

import { useState, useEffect, useCallback } from "react"
import Image from "next/image"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { MessageSquare, Send, Check, CheckCheck, RefreshCw, AlertCircle, Lock, Filter } from "lucide-react"
import { formatRelativeTime } from "@/utils/formatting"
import { Comment } from "@/types/social"
import { PlatformIcon } from "@/components/icons/platform-icons"
import { usePlan } from "@/hooks/plan/plan"
import { UpgradeModal } from "@/components/billing/UpgradeModal"

interface InboxData {
  comments: Comment[]
}

export default function InboxPage() {
  const { plan, hasFeature, isLoading: planLoading } = usePlan()
  const [selectedItem, setSelectedItem] = useState<Comment | null>(null)
  const [replyText, setReplyText] = useState("")
  const [comments, setComments] = useState<Comment[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [replyError, setReplyError] = useState<string | null>(null)
  const [replySuccess, setReplySuccess] = useState(false)
  const [showUpgrade, setShowUpgrade] = useState(false)
  const [selectedPlatform, setSelectedPlatform] = useState<string>("all")

  const canUseInbox = !planLoading && hasFeature("inbox:view")

  // Filter comments by platform
  const filteredComments = selectedPlatform === "all" 
    ? comments 
    : comments.filter(c => c.platform === selectedPlatform)

  // Get unique platforms from comments
  const platforms = Array.from(new Set(comments.map(c => c.platform)))
  const platformCounts = platforms.reduce((acc, platform) => {
    acc[platform] = comments.filter(c => c.platform === platform).length
    return acc
  }, {} as Record<string, number>)

  const unreadCount = filteredComments.filter((c) => !c.isRead).length

  const fetchInbox = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const [inboxRes, readRes] = await Promise.all([
        fetch("/api/v1/inbox", { credentials: "include" }),
        fetch("/api/v1/inbox/mark-read", { credentials: "include" }),
      ])
      if (!inboxRes.ok) {
        const body = await inboxRes.json().catch(() => ({}))
        throw new Error(body.message || `Request failed (${inboxRes.status})`)
      }
      const data: InboxData = await inboxRes.json()
      const readIds: string[] = readRes.ok ? (await readRes.json().catch(() => [])) : []
      const readSet = new Set(readIds)
      setComments(
        (data.comments ?? []).map((c) => ({ ...c, timestamp: new Date(c.timestamp), isRead: readSet.has(c.id) }))
      )
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load inbox")
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchInbox()
  }, [fetchInbox])

  const handleReply = async () => {
    if (!replyText.trim()) return
    if (!selectedItem) return
    setIsSending(true)
    setReplyError(null)
    setReplySuccess(false)

    const body = {
      accountId: selectedItem.accountId,
      type: "comment",
      targetId: selectedItem.id,
      content: replyText,
    }

    try {
      const res = await fetch("/api/v1/inbox/reply", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const resBody = await res.json().catch(() => ({}))
        const msg: string = resBody.message || `Failed to send reply (${res.status})`
        throw new Error(msg)
      }
      setComments((prev) =>
        prev.map((c) => (c.id === selectedItem.id ? { ...c, isRead: true } : c))
      )
      setReplyText("")
      setReplySuccess(true)
      setTimeout(() => setReplySuccess(false), 3000)
    } catch (err: unknown) {
      setReplyError(err instanceof Error ? err.message : "Failed to send reply")
    } finally {
      setIsSending(false)
    }
  }

  const handleMarkAsRead = (id: string) => {
    setComments((prev) => prev.map((c) => (c.id === id ? { ...c, isRead: true } : c)))
    if (selectedItem?.id === id) {
      setSelectedItem({ ...selectedItem, isRead: true })
    }
    fetch("/api/v1/inbox/mark-read", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, type: "comment" }),
    })
  }

  if (!canUseInbox) {
    return (
      <>
        <div className="p-6">
          <div className="max-w-6xl mx-auto space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Comments Inbox</h1>
              <p className="text-muted-foreground mt-1">
                Manage comments from all your social accounts
              </p>
            </div>

            <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                <Lock className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold mb-2">Social Inbox - Pro Feature</h3>
              <p className="text-muted-foreground mb-6 max-w-md">
                Manage and respond to comments from all your social accounts in one unified inbox. Available on Pro and Team plans.
              </p>
              <Button onClick={() => setShowUpgrade(true)}>
                Upgrade to Pro
              </Button>
            </div>
          </div>
        </div>
        <UpgradeModal 
          open={showUpgrade} 
          onClose={() => setShowUpgrade(false)} 
          trigger="inbox:view"
        />
      </>
    )
  }

  return (
    <div className="p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Comments Inbox</h1>
            <p className="text-muted-foreground mt-1">
              Manage comments from all your social accounts
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={fetchInbox} disabled={isLoading}>
            <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <Tabs value={selectedPlatform} onValueChange={setSelectedPlatform} className="space-y-6">
          <TabsList className="grid w-full max-w-2xl grid-cols-auto">
            <TabsTrigger value="all" className="flex items-center gap-2">
              <Filter className="h-4 w-4" />
              All ({comments.length})
            </TabsTrigger>
            {platforms.map((platform) => (
              <TabsTrigger key={platform} value={platform} className="flex items-center gap-2">
                <PlatformIcon platform={platform} size={16} />
                <span className="capitalize">{platform} ({platformCounts[platform] || 0})</span>
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value={selectedPlatform}>
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <Card>
                  <CardHeader>
                    <CardTitle>
                      {selectedPlatform === "all" ? "All Comments" : 
                       `${selectedPlatform.charAt(0).toUpperCase() + selectedPlatform.slice(1)} Comments`}
                    </CardTitle>
                    <CardDescription>
                      {isLoading
                        ? "Loading..."
                        : `${filteredComments.length} total · ${unreadCount} unread`}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {isLoading ? (
                      <div className="space-y-3">
                        {Array.from({ length: 4 }).map((_, i) => (
                          <div key={i} className="h-20 rounded-lg border bg-muted animate-pulse" />
                        ))}
                      </div>
                    ) : filteredComments.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-16 text-center">
                        <MessageSquare className="h-12 w-12 text-muted-foreground mb-3" />
                        <p className="text-sm font-medium mb-1">
                          {selectedPlatform === "all" ? "No comments yet" : `No ${selectedPlatform} comments yet`}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {selectedPlatform === "all" 
                            ? "Comments on your published posts will appear here"
                            : `Comments from ${selectedPlatform} posts will appear here`}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {filteredComments.map((item) => {
                          const isSelected = selectedItem?.id === item.id

                          return (
                            <div
                              key={item.id}
                              onClick={() => {
                                setSelectedItem(item)
                                setReplyError(null)
                                setReplySuccess(false)
                                setReplyText("")
                              }}
                              className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-all ${
                                isSelected
                                  ? "border-primary bg-primary/5"
                                  : "border-border hover:border-primary/50"
                              } ${!item.isRead ? "bg-accent/40" : ""}`}
                            >
                              <div className="relative shrink-0">
                                <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center overflow-hidden">
                                  {item.authorAvatar ? (
                                    <Image
                                      src={item.authorAvatar}
                                      alt="avatar"
                                      width={40}
                                      height={40}
                                      unoptimized
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <MessageSquare className="h-5 w-5 text-muted-foreground" />
                                  )}
                                </div>
                                <div className="absolute -bottom-1 -right-1">
                                  <PlatformIcon platform={item.platform} size={16} />
                                </div>
                              </div>

                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-1">
                                  <p className="font-medium text-sm truncate">
                                    {item.author}
                                  </p>
                                  {!item.isRead && (
                                    <Badge variant="secondary" className="h-5 shrink-0">
                                      New
                                    </Badge>
                                  )}
                                  <span className="text-xs text-muted-foreground ml-auto shrink-0">
                                    {formatRelativeTime(item.timestamp)}
                                  </span>
                                </div>
                                <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                                  {item.content}
                                </p>
                                {item.postContent && (
                                  <div className="p-2 bg-muted/50 rounded text-xs text-muted-foreground mb-2">
                                    <span className="font-medium">On post:</span> {item.postContent.slice(0, 100)}{item.postContent.length > 100 ? '...' : ''}
                                  </div>
                                )}
                                <div className="flex items-center gap-2">
                                  <Badge variant="outline" className="text-xs capitalize h-5">
                                    {item.platform}
                                  </Badge>
                                </div>
                              </div>

                              {item.isRead ? (
                                <CheckCheck className="h-4 w-4 text-primary shrink-0 mt-1" />
                              ) : (
                                <Check className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              <div>
                <Card className="sticky top-6">
                  <CardHeader>
                    <CardTitle>Reply</CardTitle>
                    <CardDescription>
                      {selectedItem ? "Respond to this item" : "Select an item to reply"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {selectedItem ? (
                      <div className="space-y-4">
                        <div className="p-3 rounded-lg bg-muted">
                          <div className="flex items-center gap-2 mb-2">
                            <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center overflow-hidden">
                              {selectedItem.authorAvatar ? (
                                <Image src={selectedItem.authorAvatar} alt="avatar" width={32} height={32} unoptimized className="h-full w-full object-cover" />
                              ) : (
                                <MessageSquare className="h-4 w-4 text-muted-foreground" />
                              )}
                            </div>
                            <div>
                              <p className="text-sm font-medium">{selectedItem.author}</p>
                              <div className="flex items-center gap-1">
                                <PlatformIcon platform={selectedItem.platform} size={12} />
                                <p className="text-xs text-muted-foreground capitalize">
                                  {selectedItem.platform} · {formatRelativeTime(selectedItem.timestamp)}
                                </p>
                              </div>
                            </div>
                          </div>
                          <p className="text-sm mb-2">{selectedItem.content}</p>
                          {selectedItem.postContent && (
                            <div className="p-2 bg-background rounded text-xs">
                              <span className="font-medium text-muted-foreground">Original post:</span>
                              <p className="mt-1 text-foreground">{selectedItem.postContent}</p>
                            </div>
                          )}
                        </div>

                        {replySuccess && (
                          <div className="rounded-md bg-green-500/10 border border-green-500/20 p-3 text-sm text-green-600 flex items-center gap-2">
                            <CheckCheck className="h-4 w-4" />
                            Reply sent successfully
                          </div>
                        )}

                        {replyError && (
                          <div className="rounded-md bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive flex items-center gap-2">
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            {replyError}
                          </div>
                        )}

                        <div>
                          <Textarea
                            placeholder="Write your reply..."
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            className="min-h-[120px] resize-none"
                          />
                        </div>

                        <div className="space-y-2">
                          <Button
                            onClick={handleReply}
                            disabled={!replyText.trim() || isSending}
                            className="w-full"
                          >
                            {isSending ? (
                              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                              <Send className="mr-2 h-4 w-4" />
                            )}
                            {isSending ? "Sending..." : "Send Reply"}
                          </Button>

                          {!selectedItem.isRead && (
                            <Button
                              variant="outline"
                              onClick={() => handleMarkAsRead(selectedItem.id)}
                              className="w-full"
                            >
                              <CheckCheck className="mr-2 h-4 w-4" />
                              Mark as Read
                            </Button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-12 text-center">
                        <MessageSquare className="h-12 w-12 text-muted-foreground mb-3" />
                        <p className="text-sm text-muted-foreground">
                          Select a comment to reply
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <UpgradeModal 
          open={showUpgrade} 
          onClose={() => setShowUpgrade(false)} 
          trigger="inbox:view"
        />
      </div>
    </div>
  )
}