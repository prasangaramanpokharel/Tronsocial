"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { MessageSquare, Send, Check, CheckCheck, RefreshCw } from "lucide-react"
import { formatRelativeTime } from "@/utils/formatting"
import { Comment, Message, Platform } from "@/types/social"
import { useAccounts } from "@/contexts/AccountsContext"

const PLATFORM_COLORS: Record<Platform, string> = {
  facebook: "bg-primary",
  instagram: "bg-primary",
  tiktok: "bg-primary",
  whatsapp: "bg-primary",
  youtube: "bg-primary",
}

export default function InboxPage() {
  const { accounts } = useAccounts()
  const [activeTab, setActiveTab] = useState<"comments" | "messages">("comments")
  const [selectedItem, setSelectedItem] = useState<Comment | Message | null>(null)
  const [replyText, setReplyText] = useState("")
  const [comments, setComments] = useState<Comment[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [replyMsg, setReplyMsg] = useState("")

  const loadInbox = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/v1/inbox")
      if (res.ok) {
        const data = await res.json()
        setComments(
          (data.comments || []).map((c: Comment) => ({
            ...c,
            timestamp: new Date(c.timestamp),
          }))
        )
        setMessages(
          (data.messages || []).map((m: Message) => ({
            ...m,
            timestamp: new Date(m.timestamp),
          }))
        )
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadInbox()
  }, [loadInbox])

  const handleReply = async () => {
    if (!replyText.trim() || !selectedItem) return
    setSending(true)
    setReplyMsg("")

    const isComment = "postId" in selectedItem
    const accountId = accounts.find((a) => a.platform === selectedItem.platform)?.accountId

    if (!accountId) {
      setReplyMsg("No connected account for this platform.")
      setSending(false)
      return
    }

    try {
      const res = await fetch("/api/v1/inbox/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId,
          type: isComment ? "comment" : "message",
          targetId: isComment ? selectedItem.id : (selectedItem as Message).sender,
          content: replyText,
        }),
      })

      if (res.ok) {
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
        setReplyMsg("Reply sent.")
      } else {
        const data = await res.json()
        setReplyMsg(data.message || "Failed to send reply.")
      }
    } finally {
      setSending(false)
    }
  }

  const handleMarkAsRead = (id: string) => {
    if (activeTab === "comments") {
      setComments((prev) => prev.map((c) => (c.id === id ? { ...c, isRead: true } : c)))
    } else {
      setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, isRead: true } : m)))
    }
  }

  const unreadCount = {
    comments: comments.filter((c) => !c.isRead).length,
    messages: messages.filter((m) => !m.isRead).length,
  }

  const currentItems = activeTab === "comments" ? comments : messages

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold">Engagement Inbox</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Manage comments and messages from all your social accounts
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadInbox} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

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
                {currentItems.length} total · {activeTab === "comments" ? unreadCount.comments : unreadCount.messages} unread
              </CardDescription>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="h-20 rounded-lg bg-muted animate-pulse" />
                  ))}
                </div>
              ) : currentItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <MessageSquare className="h-10 w-10 text-muted-foreground mb-3" />
                  <p className="text-sm text-muted-foreground">
                    No {activeTab} yet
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
                        onClick={() => { setSelectedItem(item); setReplyMsg("") }}
                        className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-all ${
                          isSelected
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/50"
                        } ${!item.isRead ? "bg-accent/40" : ""}`}
                      >
                        <div className="relative shrink-0">
                          <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                            <MessageSquare className="h-5 w-5 text-muted-foreground" />
                          </div>
                          <div
                            className={`absolute -bottom-1 -right-1 h-4 w-4 rounded-full ${PLATFORM_COLORS[item.platform]} border-2 border-background`}
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="font-medium text-sm">
                              {isComment ? (item as Comment).author : (item as Message).sender}
                            </p>
                            {!item.isRead && (
                              <Badge variant="secondary" className="h-4 text-xs px-1">New</Badge>
                            )}
                            <span className="text-xs text-muted-foreground ml-auto">
                              {formatRelativeTime(item.timestamp)}
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground line-clamp-2">{item.content}</p>
                          <div className="flex items-center gap-2 mt-1.5">
                            <Badge variant="outline" className="text-xs capitalize">{item.platform}</Badge>
                          </div>
                        </div>

                        {item.isRead ? (
                          <CheckCheck className="h-4 w-4 text-primary shrink-0" />
                        ) : (
                          <Check className="h-4 w-4 text-muted-foreground shrink-0" />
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
                      <div className="h-7 w-7 rounded-full bg-primary shrink-0" />
                      <div>
                        <p className="text-sm font-medium">
                          {"postId" in selectedItem
                            ? (selectedItem as Comment).author
                            : (selectedItem as Message).sender}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatRelativeTime(selectedItem.timestamp)}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm">{selectedItem.content}</p>
                  </div>

                  <Textarea
                    placeholder="Write your reply..."
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    className="min-h-[100px] resize-none"
                  />

                  {replyMsg && (
                    <p className={`text-sm ${replyMsg.includes("sent") ? "text-primary" : "text-destructive"}`}>
                      {replyMsg}
                    </p>
                  )}

                  <div className="space-y-2">
                    <Button
                      onClick={handleReply}
                      disabled={!replyText.trim() || sending}
                      className="w-full"
                    >
                      <Send className="mr-2 h-4 w-4" />
                      {sending ? "Sending..." : "Send Reply"}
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
                  <MessageSquare className="h-10 w-10 text-muted-foreground mb-3" />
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
