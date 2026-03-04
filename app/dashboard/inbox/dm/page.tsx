"use client"

import { useState, useEffect, useCallback, useRef } from "react"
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
  ExternalLink,
} from "lucide-react"
import { formatRelativeTime } from "@/utils/formatting"
import { Message, ThreadMessage, SocialAccount } from "@/types/social"
import { PlatformIcon } from "@/components/icons/platform-icons"
import { useAccounts } from "@/contexts/AccountsContext"

const platformColors: Record<string, string> = {
  facebook: "bg-blue-500",
  instagram: "bg-pink-500",
}

export default function DMPage() {
  const { accounts, isLoading: accountsLoading } = useAccounts()
  const [selectedAccount, setSelectedAccount] = useState<SocialAccount | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [igSetupRequired, setIgSetupRequired] = useState(false)
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null)
  const [thread, setThread] = useState<ThreadMessage[]>([])
  const [threadLoading, setThreadLoading] = useState(false)
  const [threadError, setThreadError] = useState<string | null>(null)
  const [replyText, setReplyText] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [replyError, setReplyError] = useState<string | null>(null)
  const [replySuccess, setReplySuccess] = useState(false)
  const [attachedFile, setAttachedFile] = useState<File | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const threadEndRef = useRef<HTMLDivElement>(null)

  const connectedAccounts = accounts.filter(
    (a) => a.connectionStatus === "connected" && (a.platform === "facebook" || a.platform === "instagram")
  )

  const fetchMessages = useCallback(async (account: SocialAccount) => {
    setIsLoading(true)
    setError(null)
    setIgSetupRequired(false)
    setMessages([])
    setSelectedMessage(null)
    setThread([])
    setReplyText("")
    setAttachedFile(null)
    try {
      const res = await fetch(
        `/api/v1/inbox/dm?accountId=${encodeURIComponent(account.accountId)}`,
        { credentials: "include" }
      )
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || `Request failed (${res.status})`)
      if (body.igMessagingSetupRequired) {
        setIgSetupRequired(true)
      }
      setMessages(
        (body.messages ?? []).map((m: Message) => ({ ...m, timestamp: new Date(m.timestamp) }))
      )
    } catch (err: any) {
      setError(err.message ?? "Failed to load messages")
    } finally {
      setIsLoading(false)
    }
  }, [])

  const fetchThread = useCallback(async (msg: Message) => {
    if (!msg.conversationId) {
      setThread([{
        id: msg.id,
        fromId: msg.senderId ?? msg.id,
        fromName: msg.sender,
        fromAvatar: msg.senderAvatar,
        isPage: false,
        content: msg.content,
        timestamp: new Date(msg.timestamp),
        imageUrl: msg.imageUrl,
      }])
      return
    }
    setThreadLoading(true)
    setThreadError(null)
    try {
      const res = await fetch(
        `/api/v1/inbox/thread?accountId=${encodeURIComponent(msg.accountId)}&conversationId=${encodeURIComponent(msg.conversationId)}`,
        { credentials: "include" }
      )
      const body = await res.json()
      if (!res.ok) throw new Error(body.message || "Failed to load thread")
      setThread(
        (body.thread ?? []).map((t: ThreadMessage) => ({ ...t, timestamp: new Date(t.timestamp) }))
      )
    } catch (err: any) {
      setThreadError(err.message ?? "Failed to load thread")
    } finally {
      setThreadLoading(false)
    }
  }, [])

  useEffect(() => {
    if (selectedAccount) fetchMessages(selectedAccount)
  }, [selectedAccount, fetchMessages])

  useEffect(() => {
    if (!accountsLoading && connectedAccounts.length > 0 && !selectedAccount) {
      setSelectedAccount(connectedAccounts[0])
    }
  }, [accountsLoading, connectedAccounts, selectedAccount])

  useEffect(() => {
    if (selectedMessage) fetchThread(selectedMessage)
  }, [selectedMessage, fetchThread])

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [thread])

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
          msg = "Facebook only allows replies within 24 hours of the last message."
        }
        throw new Error(msg)
      }

      const sentMsg: ThreadMessage = {
        id: `sent_${Date.now()}`,
        fromId: "page",
        fromName: selectedAccount?.displayName || "Page",
        isPage: true,
        content: replyText,
        timestamp: new Date(),
        imageUrl: undefined,
      }
      setThread((prev) => [...prev, sentMsg])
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
          Messenger and Instagram DM conversations across all connected accounts
        </p>
      </div>

      {connectedAccounts.length === 0 && !accountsLoading && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-50 dark:bg-amber-950/30 p-4 text-sm text-amber-700 dark:text-amber-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          No Facebook or Instagram accounts connected. Connect an account from the Accounts page.
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {connectedAccounts.map((account) => {
          const isSelected = selectedAccount?.accountId === account.accountId
          return (
            <button
              key={account.accountId}
              onClick={() => setSelectedAccount(account)}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium transition-all ${
                isSelected
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-card text-foreground hover:border-primary/50 hover:bg-accent"
              }`}
            >
              <PlatformIcon platform={account.platform} size={14} />
              <span className="max-w-[140px] truncate">{account.displayName || account.username}</span>
              <span className={`text-xs ${isSelected ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                {account.platform === "facebook" ? "Facebook" : "Instagram"}
              </span>
            </button>
          )
        })}
      </div>

      {selectedAccount && (
        <div className="grid gap-0 lg:grid-cols-3 rounded-xl border overflow-hidden" style={{ minHeight: 520 }}>
          <div className="border-r flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30 shrink-0">
              <div className="flex items-center gap-2">
                <PlatformIcon platform={selectedAccount.platform} size={15} />
                <span className="font-semibold text-sm truncate max-w-[160px]">
                  {selectedAccount.displayName || selectedAccount.username}
                </span>
                {unreadCount > 0 && (
                  <Badge className="h-5 min-w-5 px-1 text-xs">{unreadCount}</Badge>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => fetchMessages(selectedAccount)}
                disabled={isLoading}
                title="Refresh"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
              </Button>
            </div>

            {error && (
              <div className="mx-3 mt-3 flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex-1 divide-y overflow-y-auto">
              {isLoading ? (
                <div className="p-4 space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="h-14 rounded-lg bg-muted animate-pulse" />
                  ))}
                </div>
              ) : igSetupRequired ? (
                <div className="mx-3 mt-4 rounded-lg border border-amber-400/40 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-amber-800 dark:text-amber-300 space-y-2.5">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <p className="font-semibold">Instagram Messaging setup required</p>
                  </div>
                  <p className="leading-relaxed">
                    The Meta app needs the <strong>Messenger</strong> product enabled and the{" "}
                    <code className="rounded bg-amber-100 dark:bg-amber-900/50 px-1 py-0.5">instagram_manage_messages</code>{" "}
                    permission activated before DMs can be read.
                  </p>
                  <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                    <li>Open your app at <strong>developers.facebook.com</strong></li>
                    <li>Go to <strong>Add a product</strong> → add <strong>Messenger</strong></li>
                    <li>Under <strong>Messenger → Instagram settings</strong>, add your Instagram account</li>
                    <li>Go to <strong>App Review → Permissions</strong>, enable <code className="rounded bg-amber-100 dark:bg-amber-900/50 px-1 py-0.5">instagram_manage_messages</code></li>
                    <li>Reconnect your Instagram account from the Accounts page</li>
                  </ol>
                  <a
                    href="https://developers.facebook.com/docs/messenger-platform/instagram/get-started"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium underline underline-offset-2"
                  >
                    Meta docs: Instagram Messaging setup
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
                  <MessageSquare className="h-9 w-9 text-muted-foreground mb-3" />
                  <p className="text-sm font-medium mb-1">No conversations</p>
                  <p className="text-xs text-muted-foreground">
                    {selectedAccount.platform === "instagram"
                      ? "Instagram DM conversations will appear here"
                      : "Messenger conversations for this page will appear here"}
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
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
                      className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-primary/8 border-l-2 border-l-primary"
                          : "hover:bg-muted/50"
                      } ${!msg.isRead ? "bg-accent/30" : ""}`}
                    >
                      <div className="relative shrink-0">
                        <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center overflow-hidden">
                          {msg.senderAvatar ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={msg.senderAvatar} alt="avatar" className="h-full w-full object-cover" />
                          ) : (
                            <MessageSquare className="h-4 w-4 text-muted-foreground" />
                          )}
                        </div>
                        <div className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-background ${platformColors[msg.platform] ?? "bg-gray-500"}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <p className="font-medium text-sm truncate">{msg.sender}</p>
                          {!msg.isRead && <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />}
                          <span className="text-[11px] text-muted-foreground ml-auto shrink-0">
                            {formatRelativeTime(msg.timestamp)}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-1">{msg.content}</p>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-2 flex flex-col">
            {selectedMessage ? (
              <>
                <div className="flex items-center gap-3 px-5 py-3 border-b bg-muted/30 shrink-0">
                  <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0">
                    {selectedMessage.senderAvatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={selectedMessage.senderAvatar} alt="avatar" className="h-full w-full object-cover" />
                    ) : (
                      <MessageSquare className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm leading-none">{selectedMessage.sender}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 capitalize">
                      {selectedMessage.platform === "instagram" ? "Instagram" : "Facebook"} · {formatRelativeTime(selectedMessage.timestamp)}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 shrink-0"
                    onClick={() => fetchThread(selectedMessage)}
                    disabled={threadLoading}
                    title="Refresh thread"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${threadLoading ? "animate-spin" : ""}`} />
                  </Button>
                </div>

                <div className="flex-1 px-5 py-4 overflow-y-auto space-y-3">
                  {threadLoading ? (
                    <div className="space-y-3">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className={`flex gap-2 ${i % 2 === 0 ? "" : "justify-end"}`}>
                          <div className={`h-10 rounded-2xl bg-muted animate-pulse ${i % 2 === 0 ? "w-2/3" : "w-1/2"}`} />
                        </div>
                      ))}
                    </div>
                  ) : threadError ? (
                    <div className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {threadError}
                    </div>
                  ) : (
                    thread.map((msg) => (
                      <div key={msg.id} className={`flex gap-2.5 ${msg.isPage ? "flex-row-reverse" : "flex-row"}`}>
                        {!msg.isPage && (
                          <div className="h-7 w-7 rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0 mt-1">
                            {msg.fromAvatar ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={msg.fromAvatar} alt="avatar" className="h-full w-full object-cover" />
                            ) : (
                              <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
                            )}
                          </div>
                        )}
                        <div className={`max-w-[72%] ${msg.isPage ? "items-end" : "items-start"} flex flex-col gap-1`}>
                          <div className={`rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
                            msg.isPage
                              ? "bg-primary text-primary-foreground rounded-tr-sm"
                              : "bg-muted rounded-tl-sm"
                          }`}>
                            {msg.imageUrl && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={msg.imageUrl}
                                alt="attachment"
                                className="rounded-lg max-w-full mb-1.5 max-h-52 object-contain"
                              />
                            )}
                            {msg.content && <span>{msg.content}</span>}
                          </div>
                          <span className="text-[10px] text-muted-foreground px-1">
                            {formatRelativeTime(msg.timestamp)}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                  <div ref={threadEndRef} />
                </div>

                <div className="px-5 py-4 border-t space-y-2.5 shrink-0">
                  {isFbWindowExpired && (
                    <div className="rounded-lg border border-amber-400/40 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-700 dark:text-amber-400 flex items-start gap-2">
                      <Clock className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>24-hour window expired. Facebook only allows replies within 24 hours.</span>
                    </div>
                  )}
                  {replySuccess && (
                    <div className="rounded-lg bg-green-500/10 border border-green-500/20 px-3 py-2 text-xs text-green-600 flex items-center gap-2">
                      <CheckCheck className="h-3.5 w-3.5" />
                      Reply sent
                    </div>
                  )}
                  {replyError && (
                    <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-3 py-2 text-xs text-destructive flex items-start gap-2">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      {replyError}
                    </div>
                  )}
                  <Textarea
                    placeholder={isFbWindowExpired ? "Reply window expired" : "Write a reply… (Ctrl+Enter to send)"}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleReply()
                    }}
                    className="min-h-[72px] resize-none text-sm"
                    disabled={isFbWindowExpired}
                  />
                  <div className="flex items-center gap-2">
                    {canAttachImage && (
                      <>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/gif,image/webp"
                          className="hidden"
                          onChange={(e) => setAttachedFile(e.target.files?.[0] ?? null)}
                        />
                        {attachedFile ? (
                          <div className="flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs flex-1 min-w-0">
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
                            Attach
                          </Button>
                        )}
                      </>
                    )}
                    <Button
                      onClick={handleReply}
                      disabled={(!replyText.trim() && !attachedFile) || isSending || isUploading || isFbWindowExpired}
                      className="ml-auto gap-1.5"
                      size="sm"
                    >
                      {isUploading || isSending ? (
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      {isUploading ? "Uploading…" : isSending ? "Sending…" : "Send"}
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center h-full py-24 text-center px-8">
                <MessageSquare className="h-12 w-12 text-muted-foreground/40 mb-4" />
                <p className="text-sm font-medium text-muted-foreground">Select a conversation</p>
                <p className="text-xs text-muted-foreground/70 mt-1">
                  Choose a message from the list to view the full thread and reply
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
