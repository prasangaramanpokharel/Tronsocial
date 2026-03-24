"use client"

import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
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
  Users,
  ChevronDown,
  ChevronUp,
  Lock,
} from "lucide-react"
import { formatRelativeTime } from "@/utils/formatting"
import { Message, ThreadMessage, SocialAccount } from "@/types/social"
import { PlatformIcon } from "@/components/icons/platform-icons"
import { useAccounts } from "@/contexts/accountsContext"
import { usePlan } from "@/hooks/plan/plan"
import { UpgradeModal } from "@/components/billing/UpgradeModal"

const platformColors: Record<string, string> = {
  facebook: "bg-blue-500",
  instagram: "bg-pink-500",
}

function ReactionBar({ reactions }: { reactions: NonNullable<ThreadMessage["reactions"]> }) {
  if (!reactions.length) return null
  const shown = reactions.slice(0, 3)
  const extra = reactions.slice(3).reduce((s, r) => s + r.count, 0)
  return (
    <div className="flex items-center gap-1 mt-1 flex-wrap">
      {shown.map((r) => (
        <span
          key={r.emoji}
          className="inline-flex items-center gap-0.5 rounded-full border bg-background px-1.5 py-0.5 text-[11px] shadow-sm"
        >
          <span>{r.emoji}</span>
          {r.count > 1 && <span className="text-muted-foreground">{r.count}</span>}
        </span>
      ))}
      {extra > 0 && (
        <span className="text-[11px] text-muted-foreground">+{extra}</span>
      )}
    </div>
  )
}

export default function DMPage() {
  const { accounts, isLoading: accountsLoading } = useAccounts()
  const { plan, hasFeature, isLoading: planLoading } = usePlan()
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
  const [showUpgrade, setShowUpgrade] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const bulkFileInputRef = useRef<HTMLInputElement>(null)
  const threadEndRef = useRef<HTMLDivElement>(null)

  const [bulkMode, setBulkMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [bulkText, setBulkText] = useState("")
  const [bulkFile, setBulkFile] = useState<File | null>(null)
  const [isBulkSending, setIsBulkSending] = useState(false)
  const [bulkResults, setBulkResults] = useState<{ sent: number; failed: number } | null>(null)
  const [bulkError, setBulkError] = useState<string | null>(null)

  const canUseDMs = !planLoading && hasFeature("inbox:dm")

  const connectedAccounts = useMemo(
    () => accounts.filter(
      (a) => a.connectionStatus === "connected" && (a.platform === "facebook" || a.platform === "instagram")
    ),
    [accounts]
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
    setSelectedIds(new Set())
    setBulkResults(null)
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
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load messages")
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
        reactions: msg.reactions,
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
    } catch (err: unknown) {
      setThreadError(err instanceof Error ? err.message : "Failed to load thread")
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
      } catch (err: unknown) {
        setReplyError(err instanceof Error ? err.message : "File upload failed")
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
        imageUrl: attachedFile ? URL.createObjectURL(attachedFile) : undefined,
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
    } catch (err: unknown) {
      setReplyError(err instanceof Error ? err.message : "Failed to send reply")
    } finally {
      setIsSending(false)
    }
  }

  const allSelected = messages.length > 0 && selectedIds.size === messages.length
  const someSelected = selectedIds.size > 0 && !allSelected

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(messages.map((m) => m.id)))
    }
  }

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const handleBulkSend = async () => {
    if (!bulkText.trim() && !bulkFile) return
    if (selectedIds.size === 0) return
    if (!selectedAccount) return

    setIsBulkSending(true)
    setBulkError(null)
    setBulkResults(null)

    let attachmentId: string | undefined
    if (bulkFile && selectedAccount.platform === "facebook") {
      try {
        const form = new FormData()
        form.append("file", bulkFile)
        form.append("accountId", selectedAccount.accountId)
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
        setBulkError(err instanceof Error ? err.message : "File upload failed")
        setIsBulkSending(false)
        return
      }
    }

    const targets = messages.filter((m) => selectedIds.has(m.id))
    let sent = 0
    let failed = 0

    await Promise.all(
      targets.map(async (msg) => {
        try {
          const res = await fetch("/api/v1/inbox/reply", {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              accountId: msg.accountId,
              type: "message",
              targetId: msg.senderId ?? msg.id,
              content: bulkText,
              ...(attachmentId ? { attachmentId } : {}),
            }),
          })
          if (!res.ok) throw new Error()
          sent++
        } catch {
          failed++
        }
      })
    )

    setBulkResults({ sent, failed })
    setIsBulkSending(false)
    if (sent > 0) {
      setSelectedIds(new Set())
      setBulkText("")
      setBulkFile(null)
      if (bulkFileInputRef.current) bulkFileInputRef.current.value = ""
    }
  }

  const unreadCount = messages.filter((m) => !m.isRead).length

  if (!canUseDMs) {
    return (
      <>
        <div className="p-6 space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Direct Messages</h1>
            <p className="text-muted-foreground mt-1 text-sm">
              Messenger and Instagram DM conversations across all connected accounts
            </p>
          </div>

          <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Lock className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Direct Messages - Pro Feature</h3>
            <p className="text-muted-foreground mb-6 max-w-md">
              Send and receive direct messages on Facebook Messenger and Instagram. Available on Pro and Team plans.
            </p>
            <Button onClick={() => setShowUpgrade(true)}>
              Upgrade to Pro
            </Button>
          </div>
        </div>
        <UpgradeModal 
          open={showUpgrade} 
          onClose={() => setShowUpgrade(false)} 
          trigger="inbox:dm"
        />
      </>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Direct Messages</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Messenger and Instagram DM conversations across all connected accounts
        </p>
      </div>

      {connectedAccounts.length === 0 && !accountsLoading && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-600">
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
        <div className="space-y-4">
          <div className="rounded-xl border overflow-hidden">
            <button
              onClick={() => setBulkMode((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-3 bg-muted/40 hover:bg-muted/60 transition-colors text-sm font-medium"
            >
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                <span>Bulk Send</span>
                {selectedIds.size > 0 && (
                  <Badge variant="secondary" className="h-5 text-xs px-1.5">
                    {selectedIds.size} selected
                  </Badge>
                )}
              </div>
              {bulkMode ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
            </button>

            {bulkMode && (
              <div className="p-4 border-t space-y-3">
                <p className="text-xs text-muted-foreground">
                  Select recipients from the conversation list, write a message, and send to all at once.
                </p>

                {bulkResults && (
                  <div className={`rounded-lg px-3 py-2 text-xs flex items-center gap-2 ${
                    bulkResults.failed === 0
                      ? "bg-green-500/10 border border-green-500/20 text-green-600"
                      : "bg-amber-500/10 border border-amber-500/30 text-amber-600"
                  }`}>
                    <CheckCheck className="h-3.5 w-3.5 shrink-0" />
                    Sent {bulkResults.sent} message{bulkResults.sent !== 1 ? "s" : ""}
                    {bulkResults.failed > 0 && `, ${bulkResults.failed} failed`}
                  </div>
                )}

                {bulkError && (
                  <div className="rounded-lg bg-destructive/10 border border-destructive/20 px-3 py-2 text-xs text-destructive flex items-start gap-2">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    {bulkError}
                  </div>
                )}

                <Textarea
                  placeholder="Write your bulk message here…"
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  className="min-h-[72px] resize-none text-sm"
                />

                <div className="flex items-center gap-2">
                  {selectedAccount.platform === "facebook" && (
                    <>
                      <input
                        ref={bulkFileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/gif,image/webp"
                        className="hidden"
                        onChange={(e) => setBulkFile(e.target.files?.[0] ?? null)}
                      />
                      {bulkFile ? (
                        <div className="flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs flex-1 min-w-0">
                          <ImageIcon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                          <span className="flex-1 truncate text-muted-foreground">{bulkFile.name}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setBulkFile(null)
                              if (bulkFileInputRef.current) bulkFileInputRef.current.value = ""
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
                          onClick={() => bulkFileInputRef.current?.click()}
                          className="gap-1.5 h-8 text-xs"
                        >
                          <Paperclip className="h-3.5 w-3.5" />
                          Attach Image
                        </Button>
                      )}
                    </>
                  )}
                  <Button
                    onClick={handleBulkSend}
                    disabled={(!bulkText.trim() && !bulkFile) || selectedIds.size === 0 || isBulkSending}
                    size="sm"
                    className="ml-auto gap-1.5"
                  >
                    {isBulkSending ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    {isBulkSending
                      ? `Sending (${selectedIds.size})…`
                      : selectedIds.size > 0
                        ? `Send to ${selectedIds.size}`
                        : "Send to selected"}
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="grid gap-0 lg:grid-cols-3 rounded-xl border overflow-hidden h-[600px]">
            <div className="border-r flex flex-col">
              <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30 shrink-0">
                <div className="flex items-center gap-2">
                  {bulkMode && messages.length > 0 && (
                    <Checkbox
                      checked={allSelected}
                      data-state={someSelected ? "indeterminate" : allSelected ? "checked" : "unchecked"}
                      onCheckedChange={toggleSelectAll}
                      aria-label="Select all"
                      className="mr-1"
                    />
                  )}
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
                  <div className="mx-3 mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-600 space-y-2.5">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <p className="font-semibold">Instagram Messaging permission required</p>
                    </div>
                    <p className="leading-relaxed">
                      The{" "}
                      <code className="rounded bg-amber-500/10 px-1 py-0.5">instagram_business_manage_messages</code>{" "}
                      permission must be enabled in your Meta app before Instagram DMs can be read.
                    </p>
                    <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                      <li>Go to <strong>developers.facebook.com</strong> → your app</li>
                      <li>Open <strong>App Review → Permissions and Features</strong></li>
                      <li>Find <code className="rounded bg-amber-500/10 px-1 py-0.5">instagram_business_manage_messages</code> → click <strong>Get advanced access</strong></li>
                      <li>Reconnect your Instagram account from the <strong>Accounts</strong> page</li>
                    </ol>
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
                    const isActiveMsg = selectedMessage?.id === msg.id
                    const isChecked = selectedIds.has(msg.id)
                    return (
                      <div
                        key={msg.id}
                        onClick={() => {
                          if (bulkMode) {
                            toggleSelect(msg.id)
                          } else {
                            setSelectedMessage(msg)
                            setReplyError(null)
                            setReplySuccess(false)
                            setReplyText("")
                            setAttachedFile(null)
                          }
                        }}
                        className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors ${
                          isActiveMsg && !bulkMode
                            ? "bg-primary/10 border-l-2 border-l-primary"
                            : isChecked
                              ? "bg-primary/5 border-l-2 border-l-primary/50"
                              : "hover:bg-muted/50"
                        } ${!msg.isRead ? "bg-accent/30" : ""}`}
                      >
                        {bulkMode && (
                          <Checkbox
                            checked={isChecked}
                            onCheckedChange={() => toggleSelect(msg.id)}
                            onClick={(e) => e.stopPropagation()}
                            className="mt-1 shrink-0"
                          />
                        )}
                        <div className="relative shrink-0">
                          <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center overflow-hidden">
                            {msg.senderAvatar ? (
                              <Image src={msg.senderAvatar} alt="avatar" width={36} height={36} unoptimized className="h-full w-full object-cover" />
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
                          <p className="text-xs text-muted-foreground line-clamp-1">
                            {msg.imageUrl ? "📷 Image" : msg.videoUrl ? "🎥 Video" : msg.content}
                          </p>
                          {msg.reactions && msg.reactions.length > 0 && (
                            <ReactionBar reactions={msg.reactions} />
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            <div className="lg:col-span-2 flex flex-col overflow-hidden">
              {/* Debug info */}
              {process.env.NODE_ENV === 'development' && (
                <div className="fixed top-4 right-4 bg-black text-white p-2 text-xs z-50 rounded">
                  selectedMessage: {selectedMessage ? selectedMessage.id : 'null'}<br />
                  bulkMode: {bulkMode ? 'true' : 'false'}<br />
                  should show: {selectedMessage && !bulkMode ? 'YES' : 'NO'}
                </div>
              )}
              {selectedMessage && !bulkMode ? (
                <>
                  <div className="flex items-center gap-3 px-5 py-3 border-b bg-muted/30 shrink-0">
                    <div className="h-9 w-9 rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0">
                      {selectedMessage.senderAvatar ? (
                        <Image src={selectedMessage.senderAvatar} alt="avatar" width={36} height={36} unoptimized className="h-full w-full object-cover" />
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
                              <Image src={msg.fromAvatar} alt="avatar" width={28} height={28} unoptimized className="h-full w-full object-cover" />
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
                                <Image
                                  src={msg.imageUrl}
                                  alt="attachment"
                                  width={400}
                                  height={208}
                                  unoptimized
                                  className="rounded-lg max-w-full mb-1.5 max-h-52 object-contain cursor-pointer"
                                  onClick={() => window.open(msg.imageUrl, "_blank")}
                                />
                              )}
                              {msg.videoUrl && (
                                <video
                                  src={msg.videoUrl}
                                  controls
                                  className="rounded-lg max-w-full mb-1.5 max-h-52"
                                />
                              )}
                              {msg.sticker && !msg.imageUrl && (
                                <Image src={msg.sticker} alt="sticker" width={80} height={80} unoptimized className="max-h-20 mb-1" />
                              )}
                              {msg.content && <span>{msg.content}</span>}
                            </div>
                            {msg.reactions && msg.reactions.length > 0 && (
                              <ReactionBar reactions={msg.reactions} />
                            )}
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
                      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-600 flex items-start gap-2">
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
                  {bulkMode ? (
                    <>
                      <p className="text-sm font-medium text-muted-foreground">Bulk Send Mode</p>
                      <p className="text-xs text-muted-foreground/70 mt-1">
                        Check conversations on the left, write your message above, then hit Send.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-medium text-muted-foreground">Select a conversation</p>
                      <p className="text-xs text-muted-foreground/70 mt-1">
                        Choose a message from the list to view the full thread and reply
                      </p>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
