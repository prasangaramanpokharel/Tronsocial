"use client"

import { useState, useEffect, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  HelpCircle,
  Plus,
  RefreshCw,
  CheckCircle2,
  Clock,
  XCircle,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  Send,
  AlertCircle,
} from "lucide-react"
import type { Ticket, TicketType, TicketStatus } from "@/types/subscription"

const TYPE_LABELS: Record<TicketType, string> = {
  general: "General",
  billing: "Billing",
  technical: "Technical",
  feature_request: "Feature Request",
  abuse: "Abuse Report",
}

const STATUS_CONFIG: Record<TicketStatus, { label: string; icon: React.ElementType; color: string; bg: string }> = {
  open: { label: "Open", icon: AlertCircle, color: "text-amber-600", bg: "bg-amber-500/10 border-amber-500/30" },
  in_progress: { label: "In Progress", icon: Clock, color: "text-blue-600", bg: "bg-blue-500/10 border-blue-500/30" },
  resolved: { label: "Resolved", icon: CheckCircle2, color: "text-green-600", bg: "bg-green-500/10 border-green-500/30" },
  closed: { label: "Closed", icon: XCircle, color: "text-muted-foreground", bg: "bg-muted/50 border-border" },
}

export default function TicketsPage() {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  // New ticket form
  const [showForm, setShowForm] = useState(false)
  const [formIssue, setFormIssue] = useState("")
  const [formType, setFormType] = useState<TicketType>("general")
  const [submitting, setSubmitting] = useState(false)

  const fetchTickets = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/v1/admin/tickets?limit=50", { credentials: "include" })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setTickets(data.tickets as Ticket[])
      setTotal(data.total as number)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load tickets")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchTickets()
  }, [fetchTickets])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formIssue.trim()) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch("/api/v1/admin/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ issue: formIssue.trim(), type: formType }),
      })
      if (!res.ok) {
        const body = await res.json().catch(() => ({}))
        throw new Error(body.message || `HTTP ${res.status}`)
      }
      setFormIssue("")
      setFormType("general")
      setShowForm(false)
      setSuccessMsg("Ticket submitted! Our team will respond shortly.")
      setTimeout(() => setSuccessMsg(null), 5000)
      await fetchTickets()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit ticket")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="p-6 space-y-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <HelpCircle className="h-6 w-6 text-muted-foreground" />
            Help & Support
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Submit a support request or view your existing tickets
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            onClick={fetchTickets}
            disabled={loading}
            title="Refresh"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <Button
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={() => setShowForm((v) => !v)}
          >
            <Plus className="h-3.5 w-3.5" />
            New Ticket
          </Button>
        </div>
      </div>

      {/* Status messages */}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-green-500/30 bg-green-500/10 p-3 text-sm text-green-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {successMsg}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* New ticket form */}
      {showForm && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Submit a Support Request</CardTitle>
            <CardDescription className="text-xs">
              Describe your issue and our team will get back to you as soon as possible.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="ticket-type" className="text-xs font-medium">
                  Type
                </Label>
                <Select
                  value={formType}
                  onValueChange={(v) => setFormType(v as TicketType)}
                >
                  <SelectTrigger id="ticket-type" className="h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.entries(TYPE_LABELS) as [TicketType, string][]).map(([val, label]) => (
                      <SelectItem key={val} value={val} className="text-sm">
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ticket-issue" className="text-xs font-medium">
                  Describe your issue
                </Label>
                <Textarea
                  id="ticket-issue"
                  placeholder="Please describe your issue in detail — the more context you provide, the faster we can help."
                  rows={5}
                  value={formIssue}
                  onChange={(e) => setFormIssue(e.target.value)}
                  className="text-sm resize-none"
                  required
                />
                <p className="text-[10px] text-muted-foreground text-right">
                  {formIssue.length} / 2000
                </p>
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  onClick={() => { setShowForm(false); setFormIssue(""); setFormType("general") }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                  disabled={submitting || !formIssue.trim()}
                >
                  {submitting ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  {submitting ? "Submitting…" : "Submit Ticket"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Ticket list */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-muted-foreground">
            Your Tickets
            {!loading && (
              <span className="ml-2 text-xs font-normal">({total})</span>
            )}
          </h2>
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-20 rounded-xl border bg-muted/20 animate-pulse" />
            ))}
          </div>
        ) : tickets.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16 text-center gap-3">
              <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                <MessageSquare className="h-6 w-6 text-muted-foreground" />
              </div>
              <div>
                <p className="text-sm font-medium mb-1">No tickets yet</p>
                <p className="text-xs text-muted-foreground">
                  Have a question or issue? Submit your first support ticket.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="mt-1 h-8 gap-1.5 text-xs"
                onClick={() => setShowForm(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                New Ticket
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {tickets.map((ticket) => {
              const cfg = STATUS_CONFIG[ticket.status] ?? STATUS_CONFIG.open
              const StatusIcon = cfg.icon
              const isExpanded = expandedId === ticket.id
              const createdDate = new Date(ticket.createdAt).toLocaleDateString("en-US", {
                month: "short", day: "numeric", year: "numeric",
              })

              return (
                <Card key={ticket.id} className="overflow-hidden">
                  <button
                    className="w-full text-left px-5 py-4 hover:bg-muted/20 transition-colors"
                    onClick={() => setExpandedId(isExpanded ? null : ticket.id)}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${cfg.bg}`}>
                        <StatusIcon className={`h-3.5 w-3.5 ${cfg.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <Badge variant="outline" className="text-[10px] h-4 px-1.5">
                            {TYPE_LABELS[ticket.type] ?? ticket.type}
                          </Badge>
                          <span className={`text-[10px] font-medium ${cfg.color}`}>
                            {cfg.label}
                          </span>
                          <span className="text-[10px] text-muted-foreground ml-auto shrink-0">
                            {createdDate}
                          </span>
                        </div>
                        <p className="text-sm line-clamp-2 text-foreground leading-snug">
                          {ticket.issue}
                        </p>
                        {ticket.response && !isExpanded && (
                          <p className="text-xs text-green-600 mt-1">
                            <CheckCircle2 className="inline h-3 w-3 mr-1" />
                            Response received
                          </p>
                        )}
                      </div>
                      <div className="shrink-0 mt-1 text-muted-foreground">
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </div>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-5 pb-5 border-t bg-muted/10 space-y-4 pt-4">
                      {/* Full issue text */}
                      <div>
                        <p className="text-xs font-medium text-muted-foreground mb-1.5">Your message</p>
                        <p className="text-sm leading-relaxed whitespace-pre-wrap">{ticket.issue}</p>
                      </div>

                      {/* Support response */}
                      {ticket.response ? (
                        <div className="rounded-lg border border-green-500/20 bg-green-500/8 p-4">
                          <div className="flex items-center gap-2 mb-2">
                            <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                            <p className="text-xs font-semibold text-green-700">Support Response</p>
                            {ticket.respondedAt && (
                              <span className="text-[10px] text-muted-foreground ml-auto">
                                {new Date(ticket.respondedAt).toLocaleDateString("en-US", {
                                  month: "short", day: "numeric", year: "numeric",
                                })}
                              </span>
                            )}
                          </div>
                          <p className="text-sm leading-relaxed whitespace-pre-wrap">{ticket.response}</p>
                        </div>
                      ) : (
                        <div className="rounded-lg border border-dashed border-border p-4 flex items-center gap-3">
                          <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Awaiting response</p>
                            <p className="text-xs text-muted-foreground">
                              Our team typically responds within 1–2 business days.
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Ticket ID for reference */}
                      <p className="text-[10px] text-muted-foreground">
                        Ticket ID: <span className="font-mono">{ticket.id}</span>
                      </p>
                    </div>
                  )}
                </Card>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
