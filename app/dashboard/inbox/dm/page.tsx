"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import {
  MessageSquare,
  Send,
  CheckCheck,
  RefreshCw,
  AlertCircle,
  Clock,
  Paperclip,
  X,
  Image as ImageIcon,
} from "lucide-react"
import { formatRelativeTime } from "@/utils/formatting"
import { Message, SocialAccount } from "@/types/social"
import { PlatformIcon } from "@/components/icons/platform-icons"
import { useAccounts } from "@/contexts/AccountsContext"

const platformColors: Record<string, string> = {
  facebook: "bg-blue-500",
  instagram: "bg-pink-500",
  tiktok: "bg-gray-900",
  youtube: "bg-red-600",
}

const platformLabels: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
  youtube: "YouTube",
}

export default function DMPage() {
  const { accounts, isLoading: accountsLoading } = useAccounts()
  const [selectedAccount, setSelectedAccount] = useState<SocialAccount | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null)
  const [replyText, setReplyText] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [replyError, setReplyError] = useState<string | null>(null)
  const [replySuccess, setReplySuccess] = useState(false)
  const [attachedFile, setAttachedFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const connectedAccounts = accounts.filter(
    (a) => a.connectionStatus === "connected" && (a.platform === "facebook" || a.platform === "instagram")
  )

  const fetchMessages = useCallback(async (account: SocialAccount) => {
    setIsLoading(true)
    setError(null)
    setMessages([])
    setSelectedMessage(null)
    try {
      const res = await fetch(
        `/api/v1/inbox/dm?accountId=${encodeURIComponent(account.accountId)}`,
        { credentials: "include" }
      )
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.message || `Request failed (${res.status})`)
      }
      const data: { messages: Message[] } = await res.json()
      setMessages(
        (data.messages ?? []).map((m) => ({ ...m, timestamp: new Date(m.timestamp) }))
      )
    } catch (err: any) {
      setError(err.message ?? "Failed to load messages")
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (selectedAccount) {
      fetchMessages(selectedAccount)
    }
  }, [selectedAccount, fetchMessages])

  useEffect(() => {
    if (!accountsLoading && connectedAccounts.length > 0 && !selectedAccount) {
      setSelectedAccount(connectedAccounts[0])
    }
  }, [accountsLoading, connectedAccounts, selectedAccount])

  const isFbWindowExpired =
    selectedMessage !== null &&
    selectedMessage.platform === "facebook" &&
    Date.now() - new Date(selectedMessage.timestamp).getTime() > 24 * 60 * 60 * 1000

  const canAttachImage =
    selectedMessage !== null &&
    selectedMessage.platform === "facebook" &&
    !isFbWindowExpired

  const handleReply = async () => {
    if (!replyText.trim() && !attachedFile) return
    if (!selectedMessage) return
    setIsSending(true)
    setReplyError(null)
    setReplySuccess(false)

    let attachmentId: string | undefined

    if (attachedFile && selectedMessage.platform === "facebook") {
      setIsUploading(true)
      try {
        const form = new FormData()
        form.append("file", attachedFile)
        form.append("accountId", selectedMessage.accountId)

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
      } catch (err: any) {
        setReplyError(err.message ?? "File upload failed")
        setIsSending(false)
        setIsUploading(false)
        return
      }
      setIsUploading(false)
    }

    try {
      const res = await fetch("/api/v1/inbox/reply", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountId: selectedMessage.accountId,
          type: "message",
          targetId: selectedMessage.senderId ?? selectedMessage.id,
          content: replyText,
          ...(attachmentId ? { attachmentId } : {}),
        }),
      })
      if (!res.ok) {
        const resBody = await res.json().catch(() => ({}))
        let msg: string = resBody.message || `Failed to send reply (${res.status})`
        if (msg.includes("outside the allowed window") || msg.includes("policy-overview")) {
          msg = "Facebook only allows replies within 24 hours of the customer's last message."
        }
        throw new Error(msg)
      }
      setMessages((prev) =>
        prev.map((m) => (m.id === selectedMessage.id ? { ...m, isRead: true } : m))
      )
      setReplyText("")
      setAttachedFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ""
      setReplySuccess(true)
      setTimeout(() => setReplySuccess(false), 3000)
    } catch (err: any) {
      setReplyError(err.message ?? "Failed to send reply")
    } finally {
      setIsSending(false)
    }
  }

  const unreadCount = messages.filter((m) => !m.isRead).length

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Direct Messages</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Manage direct messages and mentions across all connected accounts
        </p>
      </div>

      {connectedAccounts.length === 0 && !accountsLoading && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-50 dark:bg-amber-950/30 p-4 text-sm text-amber-700 dark:text-amber-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          No connected accounts. Connect an account from the Accounts page to see messages here.
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {connectedAccounts.map((account) => {
          const isSelected = selectedAccount?.accountId === account.accountId
          return (
            <button
              key={account.accountId}
              onClick={() => {
                setSelectedAccount(account)
                setReplyText("")
                setAttachedFile(null)
                setReplyError(null)
                setReplySuccess(false)
              }}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition-all ${
                isSelected
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-card text-foreground hover:border-primary/50 hover:bg-accent"
              }`}
            >
              <PlatformIcon platform={account.platform} size={14} />
              <span className="max-w-[140px] truncate">
                {account.displayName || account.username}
              </span>
              <span
                className={`text-xs ${isSelected ? "text-primary-foreground/70" : "text-muted-foreground"}`}
              >
                {platformLabels[account.platform] ?? account.platform}
              </span>
            </button>
          )
        })}
      </div>

      {selectedAccount && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <PlatformIcon platform={selectedAccount.platform} size={16} />
                    {selectedAccount.displayName || selectedAccount.username}
                    {unreadCount > 0 && (
                      <Badge className="h-5 min-w-5 px-1 text-xs">{unreadCount}</Badge>
                    )}
                  </CardTitle>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => fetchMessages(selectedAccount)}
                    disabled={isLoading}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <RefreshCw className={`h-3 w-3 ${isLoading ? "animate-spin" : ""}`} />
                    Refresh
                  </Button>
                </div>
                {error && (
                  <div className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive mt-2">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {error}
                  </div>
                )}
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="space-y-3">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="h-16 rounded-lg border bg-muted animate-pulse" />
                    ))}
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <MessageSquare className="h-10 w-10 text-muted-foreground mb-3" />
                    <p className="text-sm font-medium mb-1">No messages</p>
                    <p className="text-xs text-muted-foreground">
                      {selectedAccount.platform === "instagram"
                        ? "Instagram mentions of this account will appear here"
                        : "Facebook Messenger conversations will appear here"}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {messages.map((msg) => {
                      const isSelected = selectedMessage?.id === msg.id
                      return (
                        <div
                          key={msg.id}
                          onClick={() => {
                            setSelectedMessage(msg)
                            setReplyError(null)
                            setReplySuccess(false)
                            setReplyText("")
                            setAttachedFile(null)
                          }}
                          className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                            isSelected
                              ? "border-primary bg-primary/5"
                              : "border-border hover:border-primary/40"
                          } ${!msg.isRead ? "bg-accent/40" : ""}`}
                        >
                          <div className="relative shrink-0">
                            <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center overflow-hidden">
                              {msg.senderAvatar ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={msg.senderAvatar}
                                  alt="avatar"
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <MessageSquare className="h-4 w-4 text-muted-foreground" />
                              )}
                            </div>
                            <div
                              className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-background ${
                                platformColors[msg.platform] ?? "bg-gray-500"
                              }`}
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-0.5">
                              <p className="font-medium text-sm truncate">{msg.sender}</p>
                              {!msg.isRead && (
                                <Badge variant="secondary" className="h-4 text-[10px] px-1 shrink-0">
                                  New
                                </Badge>
                              )}
                              <span className="text-xs text-muted-foreground ml-auto shrink-0">
                                {formatRelativeTime(msg.timestamp)}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground line-clamp-2">{msg.content}</p>
                          </div>
                          {msg.isRead && (
                            <CheckCheck className="h-3.5 w-3.5 text-primary shrink-0 mt-1" />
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
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Reply</CardTitle>
              </CardHeader>
              <CardContent>
                {selectedMessage ? (
                  <div className="space-y-3">
                    <div className="p-3 rounded-lg bg-muted text-sm">
                      <div className="flex items-center gap-2 mb-1.5">
                        <div className="h-7 w-7 rounded-full bg-primary/20 flex items-center justify-center overflow-hidden shrink-0">
                          {selectedMessage.senderAvatar ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={selectedMessage.senderAvatar}
                              alt="avatar"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-sm leading-none">{selectedMessage.sender}</p>
                          <p className="text-xs text-muted-foreground mt-0.5 capitalize">
                            {selectedMessage.platform} · {formatRelativeTime(selectedMessage.timestamp)}
                          </p>
                        </div>
                      </div>
                      <p className="text-sm">{selectedMessage.content}</p>
                    </div>

                    {replySuccess && (
                      <div className="rounded-md bg-green-500/10 border border-green-500/20 p-2.5 text-xs text-green-600 flex items-center gap-2">
                        <CheckCheck className="h-3.5 w-3.5" />
                        Reply sent successfully
                      </div>
                    )}

                    {replyError && (
                      <div className="rounded-md bg-destructive/10 border border-destructive/20 p-2.5 text-xs text-destructive flex items-center gap-2">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        {replyError}
                      </div>
                    )}

                    {isFbWindowExpired && (
                      <div className="rounded-md border border-amber-400/40 bg-amber-50 dark:bg-amber-950/30 p-2.5 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
                        <Clock className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-medium">24-hour window expired</p>
                          <p className="opacity-80 mt-0.5">
                            Facebook only allows replies within 24 hours of the last message.
                          </p>
                        </div>
                      </div>
                    )}

                    {selectedMessage.platform === "instagram" && (
                      <div className="rounded-md border border-blue-400/30 bg-blue-50 dark:bg-blue-950/30 p-2.5 text-xs text-blue-700 dark:text-blue-400">
                        Instagram DMs require advanced API access. Replies are not available.
                      </div>
                    )}

                    <Textarea
                      placeholder="Write your reply..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      className="min-h-[100px] resize-none text-sm"
                      disabled={isFbWindowExpired || selectedMessage.platform === "instagram"}
                    />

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
                          <div className="flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs">
                            <ImageIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <span className="flex-1 truncate text-muted-foreground">{attachedFile.name}</span>
                            <button
                              type="button"
                              onClick={() => {
                                setAttachedFile(null)
                                if (fileInputRef.current) fileInputRef.current.value = ""
                              }}
                              className="shrink-0 text-muted-foreground hover:text-foreground"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => fileInputRef.current?.click()}
                            className="gap-1.5 h-8 text-xs"
                          >
                            <Paperclip className="h-3.5 w-3.5" />
                            Attach image
                          </Button>
                        )}
                      </div>
                    )}

                    <Button
                      onClick={handleReply}
                      disabled={
                        (!replyText.trim() && !attachedFile) ||
                        isSending ||
                        isUploading ||
                        isFbWindowExpired ||
                        selectedMessage.platform === "instagram"
                      }
                      className="w-full"
                      size="sm"
                    >
                      {isUploading || isSending ? (
                        <RefreshCw className="mr-2 h-3.5 w-3.5 animate-spin" />
                      ) : isFbWindowExpired ? (
                        <Clock className="mr-2 h-3.5 w-3.5" />
                      ) : (
                        <Send className="mr-2 h-3.5 w-3.5" />
                      )}
                      {isUploading
                        ? "Uploading..."
                        : isSending
                        ? "Sending..."
                        : isFbWindowExpired
                        ? "Window Expired"
                        : "Send Reply"}
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <MessageSquare className="h-10 w-10 text-muted-foreground mb-3" />
                    <p className="text-xs text-muted-foreground">Select a message to reply</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
