"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { MessageSquare, Send, Check, CheckCheck, RefreshCw, AlertCircle, Clock, Paperclip, X, Image } from "lucide-react"
import { formatRelativeTime } from "@/utils/formatting"
import { Comment, Message } from "@/types/social"
import { PlatformIcon } from "@/components/icons/platform-icons"

const platformColors: Record<string, string> = {
  facebook: "bg-blue-500",
  instagram: "bg-pink-500",
  tiktok: "bg-gray-900",
  youtube: "bg-red-600",
}

interface InboxData {
  comments: Comment[]
  messages: Message[]
}

export default function InboxPage() {
  const [activeTab, setActiveTab] = useState<"comments" | "messages">("comments")
  const [selectedItem, setSelectedItem] = useState<Comment | Message | null>(null)
  const [replyText, setReplyText] = useState("")
  const [comments, setComments] = useState<Comment[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [replyError, setReplyError] = useState<string | null>(null)
  const [replySuccess, setReplySuccess] = useState(false)
  const [attachedFile, setAttachedFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const fetchInbox = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/v1/inbox", { credentials: "include" })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.message || `Request failed (${res.status})`)
      }
      const data: InboxData = await res.json()
      // Timestamps from server come as strings; parse them
      setComments(
        (data.comments ?? []).map((c) => ({ ...c, timestamp: new Date(c.timestamp) }))
      )
      setMessages(
        (data.messages ?? []).map((m) => ({ ...m, timestamp: new Date(m.timestamp) }))
      )
    } catch (err: any) {
      setError(err.message ?? "Failed to load inbox")
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchInbox()
  }, [fetchInbox])

  const handleReply = async () => {
    if (!replyText.trim() && !attachedFile) return
    if (!selectedItem) return
    setIsSending(true)
    setReplyError(null)
    setReplySuccess(false)

    const isComment = "postId" in selectedItem
    let imageUrl: string | undefined

    if (attachedFile && !isComment && selectedItem.platform === "facebook") {
      setIsUploading(true)
      try {
        const keyRes = await fetch("/api/v1/storage/upload", { credentials: "include" })
        if (!keyRes.ok) throw new Error("Could not retrieve storage key")
        const { storageKey } = await keyRes.json()

        const form = new FormData()
        form.append("file", attachedFile)
        form.append("platform", "facebook")

        const uploadRes = await fetch("/api/v1/storage/upload", {
          method: "POST",
          credentials: "include",
          headers: { "X-Storage-Key": storageKey },
          body: form,
        })
        if (!uploadRes.ok) {
          const uploadBody = await uploadRes.json().catch(() => ({}))
          throw new Error(uploadBody.message || "File upload failed")
        }
        const uploadData = await uploadRes.json()
        imageUrl = uploadData.url
      } catch (err: any) {
        setReplyError(err.message ?? "File upload failed")
        setIsSending(false)
        setIsUploading(false)
        return
      }
      setIsUploading(false)
    }

    const body = {
      accountId: selectedItem.accountId,
      type: isComment ? "comment" : "message",
      targetId: isComment
        ? selectedItem.id
        : ((selectedItem as Message).senderId ?? selectedItem.id),
      content: replyText,
      ...(imageUrl ? { imageUrl } : {}),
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
        let msg: string = resBody.message || `Failed to send reply (${res.status})`
        if (msg.includes("outside the allowed window") || msg.includes("policy-overview")) {
          msg = "Facebook only allows replies within 24 hours of the customer's last message. This conversation has expired."
        }
        throw new Error(msg)
      }
      if (isComment) {
        setComments((prev) =>
          prev.map((c) => (c.id === selectedItem.id ? { ...c, isRead: true } : c))
        )
      } else {
        setMessages((prev) =>
          prev.map((m) => (m.id === selectedItem.id ? { ...m, isRead: true } : m))
        )
      }
      setReplyText("")
      setAttachedFile(null)
      setReplySuccess(true)
      setTimeout(() => setReplySuccess(false), 3000)
    } catch (err: any) {
      setReplyError(err.message ?? "Failed to send reply")
    } finally {
      setIsSending(false)
    }
  }

  const handleMarkAsRead = (id: string) => {
    if (activeTab === "comments") {
      setComments((prev) => prev.map((c) => (c.id === id ? { ...c, isRead: true } : c)))
    } else {
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, isRead: true } : m)))
    }
    if (selectedItem?.id === id) {
      const updated = { ...selectedItem, isRead: true }
      setSelectedItem(updated)
    }
  }

  const unreadCount = {
    comments: comments.filter((c) => !c.isRead).length,
    messages: messages.filter((m) => !m.isRead).length,
  }

  const currentItems = activeTab === "comments" ? comments : messages

  // Facebook Messenger 24-hour window check
  const isFbMessageWindowExpired =
    selectedItem !== null &&
    !("postId" in selectedItem) &&
    selectedItem.platform === "facebook" &&
    Date.now() - new Date(selectedItem.timestamp).getTime() > 24 * 60 * 60 * 1000

  const canAttachImage =
    selectedItem !== null &&
    !("postId" in selectedItem) &&
    selectedItem.platform === "facebook" &&
    !isFbMessageWindowExpired

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Engagement Inbox</h1>
          <p className="text-muted-foreground mt-1">
            Manage comments and messages from all your social accounts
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

      <div className="flex gap-2">
        <Button
          variant={activeTab === "comments" ? "default" : "outline"}
          onClick={() => setActiveTab("comments")}
        >
          Comments
          {unreadCount.comments > 0 && (
            <Badge className="ml-2 h-5 min-w-5 px-1">{unreadCount.comments}</Badge>
          )}
        </Button>
        <Button
          variant={activeTab === "messages" ? "default" : "outline"}
          onClick={() => setActiveTab("messages")}
        >
          Messages
          {unreadCount.messages > 0 && (
            <Badge className="ml-2 h-5 min-w-5 px-1">{unreadCount.messages}</Badge>
          )}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* List */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>{activeTab === "comments" ? "Comments" : "Messages"}</CardTitle>
              <CardDescription>
                {isLoading
                  ? "Loading..."
                  : `${currentItems.length} total · ${
                      activeTab === "comments" ? unreadCount.comments : unreadCount.messages
                    } unread`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-20 rounded-lg border bg-muted animate-pulse" />
                  ))}
                </div>
              ) : currentItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <MessageSquare className="h-12 w-12 text-muted-foreground mb-3" />
                  <p className="text-sm font-medium mb-1">
                    No {activeTab === "comments" ? "comments" : "messages"} yet
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {activeTab === "comments"
                      ? "Comments on your published posts will appear here"
                      : "Direct messages from your connected accounts will appear here"}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {currentItems.map((item) => {
                    const isComment = "postId" in item
                    const isSelected = selectedItem?.id === item.id

                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          setSelectedItem(item)
                          setReplyError(null)
                          setReplySuccess(false)
                          setReplyText("")
                          setAttachedFile(null)
                        }}
                        className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-all ${
                          isSelected
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/50"
                        } ${!item.isRead ? "bg-accent/40" : ""}`}
                      >
                        <div className="relative shrink-0">
                          <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center overflow-hidden">
                            {(isComment
                              ? (item as Comment).authorAvatar
                              : (item as Message).senderAvatar) ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={
                                  isComment
                                    ? (item as Comment).authorAvatar
                                    : (item as Message).senderAvatar
                                }
                                alt="avatar"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <MessageSquare className="h-5 w-5 text-muted-foreground" />
                            )}
                          </div>
                          <div
                            className={`absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-background ${
                              platformColors[item.platform] ?? "bg-gray-500"
                            }`}
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="font-medium text-sm truncate">
                              {isComment
                                ? (item as Comment).author
                                : (item as Message).sender}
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
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {item.content}
                          </p>
                          <div className="flex items-center gap-2 mt-2">
                            <div className="flex items-center gap-1">
                              <PlatformIcon platform={item.platform} size={14} />
                              <Badge variant="outline" className="text-xs capitalize h-5">
                                {item.platform}
                              </Badge>
                            </div>
                            {isComment && (item as Comment).postId && (
                              <span className="text-xs text-muted-foreground">
                                on post
                              </span>
                            )}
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

        {/* Reply Panel */}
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
                        {(() => {
                          const isComment = "postId" in selectedItem
                          const avatar = isComment
                            ? (selectedItem as Comment).authorAvatar
                            : (selectedItem as Message).senderAvatar
                          return avatar ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={avatar} alt="avatar" className="h-full w-full object-cover" />
                          ) : (
                            <MessageSquare className="h-4 w-4 text-muted-foreground" />
                          )
                        })()}
                      </div>
                      <div>
                        <p className="text-sm font-medium">
                          {"postId" in selectedItem
                            ? (selectedItem as Comment).author
                            : (selectedItem as Message).sender}
                        </p>
                        <div className="flex items-center gap-1">
                          <PlatformIcon platform={selectedItem.platform} size={12} />
                          <p className="text-xs text-muted-foreground capitalize">
                            {selectedItem.platform} · {formatRelativeTime(selectedItem.timestamp)}
                          </p>
                        </div>
                      </div>
                    </div>
                    <p className="text-sm">{selectedItem.content}</p>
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

                  {/* 24-hour window warning for Facebook messages */}
                  {isFbMessageWindowExpired && (
                    <div className="rounded-md border border-amber-400/40 bg-amber-50 dark:bg-amber-950/30 p-3 text-sm text-amber-700 dark:text-amber-400 flex items-start gap-2">
                      <Clock className="h-4 w-4 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-medium">24-hour reply window expired</p>
                        <p className="text-xs mt-0.5 opacity-90">
                          Facebook only allows replies within 24 hours of the customer&apos;s last
                          message. You can still comment on posts, but Messenger replies to this
                          thread are no longer possible.
                        </p>
                      </div>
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

                  {canAttachImage && (
                    <div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/gif,image/webp"
                        className="hidden"
                        onChange={(e) => setAttachedFile(e.target.files?.[0] ?? null)}
                      />
                      {attachedFile ? (
                        <div className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                          <Image className="h-4 w-4 shrink-0 text-muted-foreground" />
                          <span className="flex-1 truncate text-muted-foreground">{attachedFile.name}</span>
                          <button
                            type="button"
                            onClick={() => { setAttachedFile(null); if (fileInputRef.current) fileInputRef.current.value = "" }}
                            className="shrink-0 text-muted-foreground hover:text-foreground"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => fileInputRef.current?.click()}
                          className="gap-2"
                        >
                          <Paperclip className="h-4 w-4" />
                          Attach image
                        </Button>
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    <Button
                      onClick={handleReply}
                      disabled={(!replyText.trim() && !attachedFile) || isSending || isUploading || isFbMessageWindowExpired}
                      className="w-full"
                    >
                      {isUploading ? (
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      ) : isSending ? (
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      ) : isFbMessageWindowExpired ? (
                        <Clock className="mr-2 h-4 w-4" />
                      ) : (
                        <Send className="mr-2 h-4 w-4" />
                      )}
                      {isUploading ? "Uploading..." : isSending ? "Sending..." : isFbMessageWindowExpired ? "Window Expired" : "Send Reply"}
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
                    Select a comment or message to reply
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
