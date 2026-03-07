"use client"

import { useEffect, useState, useCallback } from "react"
import { AlertCircle, X, MessageSquare, Clock, CheckCircle, XCircle } from "lucide-react"
import { Ticket, TicketStatus, TicketType, UpdateTicketPayload } from "@/types/subscription"

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const r = await fetch(url, options)
  if (!r.ok) {
    const body = await r.json().catch(() => ({}))
    throw new Error(body.message ?? `HTTP ${r.status}`)
  }
  if (r.status === 204) return undefined as unknown as T
  return r.json()
}

const STATUS_LABELS: Record<TicketStatus, string> = {
  open: "Open",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
}

const STATUS_COLORS: Record<TicketStatus, string> = {
  open: "bg-orange-500/10 text-orange-600",
  in_progress: "bg-blue-500/10 text-blue-600",
  resolved: "bg-green-500/10 text-green-600",
  closed: "bg-muted text-muted-foreground",
}

const TYPE_LABELS: Record<TicketType, string> = {
  general: "General",
  billing: "Billing",
  technical: "Technical",
  feature_request: "Feature Request",
  abuse: "Abuse",
}

function TicketDrawer({
  ticket,
  onClose,
  onSave,
}: {
  ticket: Ticket
  onClose: () => void
  onSave: () => void
}) {
  const [status, setStatus] = useState<TicketStatus>(ticket.status)
  const [response, setResponse] = useState(ticket.response ?? "")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSave = async () => {
    setSaving(true)
    setError(null)
    try {
      const payload: UpdateTicketPayload = {
        status,
        response: response || undefined,
      }
      await apiFetch(`/api/v1/admin/tickets/${ticket.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      onSave()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/40 backdrop-blur-sm">
      <div className="h-full w-full max-w-lg bg-background border-l border-border flex flex-col shadow-2xl overflow-y-auto">
        <div className="flex items-center justify-between border-b border-border px-6 py-4 shrink-0">
          <h2 className="font-semibold">Ticket Detail</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>

        <div className="flex flex-col gap-5 p-6 flex-1">
          {/* Meta */}
          <div className="flex flex-col gap-2 rounded-xl border border-border bg-muted/20 p-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[ticket.status]}`}>
                {STATUS_LABELS[ticket.status]}
              </span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">
                {TYPE_LABELS[ticket.type]}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{ticket.userName ?? "Unknown"}</span>
              {" · "}
              {ticket.userEmail}
            </p>
            <p className="text-xs text-muted-foreground">
              Opened {new Date(ticket.createdAt).toLocaleString()}
            </p>
          </div>

          {/* Issue */}
          <div>
            <p className="text-xs font-medium text-muted-foreground mb-1.5">Issue</p>
            <p className="text-sm leading-relaxed whitespace-pre-wrap rounded-xl border border-border bg-muted/20 px-4 py-3">
              {ticket.issue}
            </p>
          </div>

          {/* Previous response */}
          {ticket.response && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1.5">Previous Response</p>
              <p className="text-sm leading-relaxed whitespace-pre-wrap rounded-xl border border-border bg-green-500/5 px-4 py-3 text-green-700 dark:text-green-400">
                {ticket.response}
              </p>
              {ticket.respondedAt && (
                <p className="text-xs text-muted-foreground mt-1">
                  Responded {new Date(ticket.respondedAt).toLocaleString()}
                  {ticket.responderName ? ` by ${ticket.responderName}` : ""}
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
              <AlertCircle className="size-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Status */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TicketStatus)}
              className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            >
              {(Object.keys(STATUS_LABELS) as TicketStatus[]).map((s) => (
                <option key={s} value={s}>{STATUS_LABELS[s]}</option>
              ))}
            </select>
          </div>

          {/* Response */}
          <div className="flex flex-col gap-1.5 flex-1">
            <label className="text-xs font-medium text-muted-foreground">Response</label>
            <textarea
              className="flex-1 min-h-[120px] rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30 resize-none"
              value={response}
              onChange={(e) => setResponse(e.target.value)}
              placeholder="Write a response to the user…"
            />
          </div>
        </div>

        <div className="border-t border-border px-6 py-4 flex justify-end gap-2 shrink-0">
          <button
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted/50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60 transition-colors"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AdminTicketsPage() {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>("")
  const [typeFilter, setTypeFilter] = useState<string>("")
  const [selected, setSelected] = useState<Ticket | null>(null)
  const [page, setPage] = useState(1)
  const limit = 20

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) })
      if (statusFilter) params.set("status", statusFilter)
      if (typeFilter) params.set("type", typeFilter)
      const data = await apiFetch<{ tickets: Ticket[]; total: number }>(`/api/v1/admin/tickets?${params}`)
      setTickets(data.tickets)
      setTotal(data.total)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [page, statusFilter, typeFilter])

  useEffect(() => { load() }, [load])

  const totalPages = Math.ceil(total / limit)

  return (
    <div className="flex flex-col gap-6 p-6 max-w-5xl mx-auto w-full">
      <div>
        <h1 className="text-2xl font-bold">Tickets</h1>
        <p className="text-muted-foreground text-sm mt-1">Review and respond to support tickets from users.</p>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="">All statuses</option>
          {(Object.keys(STATUS_LABELS) as TicketStatus[]).map((s) => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => { setTypeFilter(e.target.value); setPage(1) }}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="">All types</option>
          {(Object.keys(TYPE_LABELS) as TicketType[]).map((t) => (
            <option key={t} value={t}>{TYPE_LABELS[t]}</option>
          ))}
        </select>
        <span className="text-xs text-muted-foreground ml-auto">{total} ticket{total !== 1 ? "s" : ""}</span>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-16 rounded-xl border border-border bg-muted/30 animate-pulse" />
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center text-muted-foreground text-sm">
          No tickets found.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {tickets.map((t) => (
            <button
              key={t.id}
              onClick={() => setSelected(t)}
              className="flex items-start gap-4 rounded-xl border border-border bg-card px-5 py-4 text-left hover:border-primary/50 hover:shadow-sm transition-all"
            >
              <MessageSquare className="size-4 mt-0.5 text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-0.5">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[t.status]}`}>
                    {STATUS_LABELS[t.status]}
                  </span>
                  <span className="text-xs text-muted-foreground">{TYPE_LABELS[t.type]}</span>
                  <span className="text-xs text-muted-foreground">·</span>
                  <span className="text-xs text-muted-foreground">{t.userName ?? t.userEmail}</span>
                </div>
                <p className="text-sm text-foreground line-clamp-2">{t.issue}</p>
              </div>
              <time className="text-xs text-muted-foreground shrink-0 mt-0.5">
                {new Date(t.createdAt).toLocaleDateString()}
              </time>
            </button>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted/50 disabled:opacity-40 transition-colors"
          >
            Previous
          </button>
          <span className="text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted/50 disabled:opacity-40 transition-colors"
          >
            Next
          </button>
        </div>
      )}

      {selected && (
        <TicketDrawer
          ticket={selected}
          onClose={() => setSelected(null)}
          onSave={() => { setSelected(null); load() }}
        />
      )}
    </div>
  )
}
