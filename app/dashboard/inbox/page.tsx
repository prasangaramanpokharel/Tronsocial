"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import Image from "next/image"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { MessageSquare, Send, Check, CheckCheck, RefreshCw, AlertCircle, Clock, Paperclip, X, Image as ImageIcon, ChevronDown } from "lucide-react"
import { formatRelativeTime } from "@/utils/formatting"
import { Comment, Message, ThreadMessage } from "@/types/social"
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

  const [thread, setThread] = useState<ThreadMessage[] | null>(null)
  const [threadLoading, setThreadLoading] = useState(false)
  const [threadError, setThreadError] = useState<string | null>(null)
  const [threadExpanded, setThreadExpanded] = useState(false)
  const threadEndRef = useRef<HTMLDivElement>(null)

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
      setMessages(
        (data.messages ?? []).map((m) => ({ ...m, timestamp: new Date(m.timestamp), isRead: readSet.has(m.id) }))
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

  const fetchThread = useCallback(async (msg: Message) => {
    if (!msg.conversationId) return
    if (msg.platform !== "facebook" && msg.platform !== "instagram") return
    setThreadLoading(true)
    setThread(null)
    setThreadError(null)
    try {
      const res = await fetch(
        `/api/v1/inbox/thread?accountId=${encodeURIComponent(msg.accountId)}&conversationId=${encodeURIComponent(msg.conversationId)}`,
        { credentials: "include" }
      )
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.message || `Failed to load thread (${res.status})`)
      }
      const data = await res.json()
      const msgs: ThreadMessage[] = (data.thread ?? []).map((m: ThreadMessage) => ({
        ...m,
        timestamp: new Date(m.timestamp),
      }))
      setThread(msgs)
      setThreadExpanded(true)
    } catch (err: unknown) {
      setThreadError(err instanceof Error ? err.message : "Failed to load thread")
    } finally {
      setThreadLoading(false)
    }
  }, [])

  useEffect(() => {
    if (threadExpanded && threadEndRef.current) {
      threadEndRef.current.scrollIntoView({ behavior: "smooth" })
    }
  }, [thread, threadExpanded])

  const handleReply = async () => {
    if (!replyText.trim() && !attachedFile) return
    if (!selectedItem) return
    setIsSending(true)
    setReplyError(null)
    setReplySuccess(false)

    const isComment = "postId" in selectedItem
    let attachmentId: string | undefined

    if (attachedFile && !isComment && selectedItem.platform === "facebook") {
      setIsUploading(true)
      try {
        const form = new FormData()
        form.append("file", attachedFile)
        form.append("accountId", selectedItem.accountId)

        const uploadRes = await fetch("/api/v1/inbox/upload-attachment", {
          method: "POST",
          credentials: "include",
          body: form,
        })
        if (!uploadRes.ok) {
          const uploadBody = await uploadRes.json().catch(() => ({}))
          throw new Error(uploadBody.message || "File upload failed")
        }
        const uploadData = await uploadRes.json()
        attachmentId = uploadData.attachmentId
      } catch (err: unknown) {
        setReplyError(err instanceof Error ? err.message : "File upload failed")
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
      ...(attachmentId ? { attachmentId } : {}),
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
        if ((selectedItem as Message).conversationId) {
          setThread((prev) =>
            prev
              ? [
                  ...prev,
                  {
                    id: `optimistic_${Date.now()}`,
                    fromId: "page",
                    fromName: "You",
                    isPage: true,
                    content: replyText,
                    timestamp: new Date(),
                  },
                ]
              : prev
          )
        }
      }
      setReplyText("")
      setAttachedFile(null)
      setReplySuccess(true)
      setTimeout(() => setReplySuccess(false), 3000)
    } catch (err: unknown) {
      setReplyError(err instanceof Error ? err.message : "Failed to send reply")
    } finally {
      setIsSending(false)
    }
  }

  const handleMarkAsRead = (id: string) => {
    const type = activeTab === "comments" ? "comment" : "message"
    if (activeTab === "comments") {
      setComments((prev) => prev.map((c) => (c.id === id ? { ...c, isRead: true } : c)))
    } else {
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, isRead: true } : m)))
    }
    if (selectedItem?.id === id) {
      setSelectedItem({ ...selectedItem, isRead: true })
    }
    fetch("/api/v1/inbox/mark-read", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, type }),
    })
  }

  const unreadCount = {
    comments: comments.filter((c) => !c.isRead).length,
    messages: messages.filter((m) => !m.isRead).length,
  }

  const currentItems = activeTab === "comments" ? comments : messages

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

  const selectedIsMessage = selectedItem !== null && !("postId" in selectedItem)
  const hasThread =
    selectedIsMessage &&
    (selectedItem as Message).conversationId &&
    ((selectedItem as Message).platform === "facebook" || (selectedItem as Message).platform === "instagram")

  return (
    <div className="p-6">
      <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Engagement Inbox</h1>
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
                          setThread(null)
                          setThreadExpanded(false)
                          if (!isComment) fetchThread(item as Message)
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
                              <Image
                                src={
                                  isComment
                                    ? (item as Comment).authorAvatar!
                                    : (item as Message).senderAvatar!
                                }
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
                  {hasThread && (
                    <div className="rounded-lg border overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setThreadExpanded((v) => !v)}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                      >
                        <span>
                          {threadLoading
                            ? "Loading conversation…"
                            : thread
                            ? `Conversation (${thread.length} messages)`
                            : "View conversation"}
                        </span>
                        {threadLoading ? (
                          <RefreshCw className="h-3 w-3 animate-spin" />
                        ) : (
                          <ChevronDown className={`h-3 w-3 transition-transform ${threadExpanded ? "rotate-180" : ""}`} />
                        )}
                      </button>

                        {threadError && (
                          <p className="text-xs text-destructive px-3 py-2 border-t">{threadError}</p>
                        )}
                        {threadExpanded && thread && thread.length > 0 && (
                        <div className="max-h-56 overflow-y-auto border-t divide-y divide-border/50">
                          {thread.map((msg) => (
                            <div
                              key={msg.id}
                              className={`px-3 py-2 flex gap-2 ${msg.isPage ? "flex-row-reverse" : ""}`}
                            >
                              <div className="h-6 w-6 rounded-full bg-muted shrink-0 overflow-hidden flex items-center justify-center">
                                {msg.fromAvatar ? (
                                  <Image src={msg.fromAvatar} alt={msg.fromName} width={24} height={24} unoptimized className="h-full w-full object-cover" />
                                ) : (
                                  <MessageSquare className="h-3 w-3 text-muted-foreground" />
                                )}
                              </div>
                              <div className={`flex-1 min-w-0 ${msg.isPage ? "items-end" : "items-start"} flex flex-col`}>
                                <div
                                  className={`inline-block max-w-[90%] rounded-xl px-3 py-1.5 text-xs ${
                                    msg.isPage
                                      ? "bg-primary text-primary-foreground"
                                      : "bg-muted text-foreground"
                                  }`}
                                >
                                  {msg.content || (msg.imageUrl ? "[Image]" : "")}
                                  {msg.imageUrl && (
                                    <Image src={msg.imageUrl} alt="attachment" width={120} height={80} unoptimized className="mt-1 rounded-md object-cover" />
                                  )}
                                </div>
                                <span className="text-[10px] text-muted-foreground mt-0.5 px-1">
                                  {formatRelativeTime(new Date(msg.timestamp))}
                                </span>
                              </div>
                            </div>
                          ))}
                          <div ref={threadEndRef} />
                        </div>
                      )}
                    </div>
                  )}

                  {!hasThread && (
                    <div className="p-3 rounded-lg bg-muted">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center overflow-hidden">
                          {(() => {
                            const isComment = "postId" in selectedItem
                            const avatar = isComment
                              ? (selectedItem as Comment).authorAvatar
                              : (selectedItem as Message).senderAvatar
                            return avatar ? (
                              <Image src={avatar} alt="avatar" width={32} height={32} unoptimized className="h-full w-full object-cover" />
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
                  )}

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

                  {isFbMessageWindowExpired && (
                    <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-600 flex items-start gap-2">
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
                          <ImageIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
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
    </div>
  )
}
