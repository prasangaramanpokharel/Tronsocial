"use client"

import { useEffect, useState, useCallback } from "react"
import Image from "next/image"
import { AlertCircle, Check, Clock, X, Ban } from "lucide-react"
import { formatRelativeTime } from "@/utils/formatting"

interface AdminPayment {
  id: string
  userId: string
  userName: string
  userEmail: string
  subscriptionId: string
  planName: string
  planPrice: number
  paymentMethodId: string | null
  paymentMethodName: string | null
  txId: string | null
  amount: number
  image: string | null
  status: "pending" | "processing" | "approved" | "rejected"
  reviewedBy: string | null
  reviewedAt: string | null
  createdAt: string
}

type NextStatus = "processing" | "approved" | "rejected"

const STATUS_STYLES: Record<string, string> = {
  pending:    "bg-orange-500/10 text-orange-600",
  processing: "bg-blue-500/10 text-blue-600",
  approved:   "bg-green-500/10 text-green-600",
  rejected:   "bg-red-500/10 text-red-600",
}

const STATUS_LABELS: Record<string, string> = {
  pending:    "Pending",
  processing: "Processing",
  approved:   "Approved",
  rejected:   "Rejected",
}

function ConfirmModal({
  payment,
  nextStatus,
  onConfirm,
  onCancel,
  saving,
}: {
  payment: AdminPayment
  nextStatus: NextStatus
  onConfirm: () => void
  onCancel: () => void
  saving: boolean
}) {
  const title =
    nextStatus === "approved"
      ? "Approve Payment"
      : nextStatus === "rejected"
      ? "Reject Payment"
      : "Mark as Processing"

  const description =
    nextStatus === "approved"
      ? `Approve रू ${Number(payment.amount).toLocaleString()} payment from ${payment.userName} for the ${payment.planName} plan? This will activate their subscription immediately.`
      : nextStatus === "rejected"
      ? `Reject this payment from ${payment.userName}? Their subscription will not be activated.`
      : `Mark this payment as processing?`

  const btnClass =
    nextStatus === "approved"
      ? "bg-green-600 hover:bg-green-700"
      : nextStatus === "rejected"
      ? "bg-destructive hover:bg-destructive/90"
      : "bg-blue-600 hover:bg-blue-700"

  const btnLabel =
    saving
      ? "Saving…"
      : nextStatus === "approved"
      ? "Approve"
      : nextStatus === "rejected"
      ? "Reject"
      : "Mark Processing"

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-background shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="font-semibold text-base">{title}</h2>
          <button onClick={onCancel} className="text-muted-foreground hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>
        <div className="px-6 py-5 space-y-4">
          <p className="text-sm text-muted-foreground">{description}</p>
          {payment.txId && (
            <p className="text-xs font-mono bg-muted rounded-lg px-3 py-2">TX: {payment.txId}</p>
          )}
          <div className="flex justify-end gap-2">
            <button
              onClick={onCancel}
              className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted/50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={saving}
              className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-60 transition-colors ${btnClass}`}
            >
              {btnLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function ImageModal({ src, onClose }: { src: string; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div className="relative max-w-lg w-full" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={onClose}
          className="absolute -top-3 -right-3 flex size-7 items-center justify-center rounded-full bg-background border border-border hover:bg-muted z-10"
        >
          <X className="size-3.5" />
        </button>
        <Image
          src={src}
          alt="Payment screenshot"
          width={600}
          height={400}
          className="w-full rounded-2xl object-contain"
        />
      </div>
    </div>
  )
}

const FILTER_OPTIONS: { label: string; value: string }[] = [
  { label: "Pending",    value: "pending" },
  { label: "Processing", value: "processing" },
  { label: "Approved",   value: "approved" },
  { label: "Rejected",   value: "rejected" },
  { label: "All",        value: "" },
]

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<AdminPayment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>("pending")
  const [confirm, setConfirm] = useState<{ payment: AdminPayment; nextStatus: NextStatus } | null>(null)
  const [saving, setSaving] = useState(false)
  const [imagePreview, setImagePreview] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const url = statusFilter
        ? `/api/v1/admin/payments?status=${statusFilter}`
        : "/api/v1/admin/payments"
      const r = await fetch(url)
      if (!r.ok) throw new Error("Failed to load")
      setPayments(await r.json())
    } catch {
      setError("Failed to load payments.")
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => { load() }, [load])

  const handleStatusChange = async (nextStatus: NextStatus) => {
    if (!confirm) return
    setSaving(true)
    try {
      const r = await fetch(`/api/v1/admin/payments/${confirm.payment.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      })
      if (!r.ok) {
        const d = await r.json().catch(() => ({}))
        throw new Error(d.message ?? "Failed to update")
      }
      setConfirm(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong")
      setConfirm(null)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-6 p-6 max-w-5xl mx-auto w-full">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Payments</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Review and approve manual payment submissions.
        </p>
      </div>

      <div className="flex gap-2 flex-wrap">
        {FILTER_OPTIONS.map(({ label, value }) => (
          <button
            key={value || "all"}
            onClick={() => setStatusFilter(value)}
            className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors ${
              statusFilter === value
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 rounded-xl border border-border bg-muted/30 animate-pulse" />
          ))}
        </div>
      ) : payments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
          No payments found.
        </div>
      ) : (
        <div className="rounded-2xl border border-border overflow-hidden">
          <div className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-3 px-4 py-2.5 bg-muted/40 text-xs font-medium text-muted-foreground uppercase tracking-wide border-b border-border">
            <span>User / Plan</span>
            <span>Amount</span>
            <span>Proof</span>
            <span>Status</span>
            <span>Actions</span>
          </div>

          {payments.map((p) => (
            <div
              key={p.id}
              className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-3 px-4 py-3.5 items-center border-b border-border last:border-0 hover:bg-muted/20 transition-colors"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{p.userName}</p>
                <p className="text-xs text-muted-foreground truncate">{p.userEmail}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {p.planName}
                  {p.txId && <span className="ml-1.5 font-mono">#{p.txId}</span>}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatRelativeTime(new Date(p.createdAt))}
                  {p.reviewedAt && (
                    <span className="ml-1.5 opacity-60">
                      · reviewed {formatRelativeTime(new Date(p.reviewedAt))}
                    </span>
                  )}
                </p>
              </div>

              <span className="text-sm font-semibold whitespace-nowrap">
                रू {Number(p.amount).toLocaleString()}
              </span>

              <div>
                {p.image ? (
                  <button
                    onClick={() => setImagePreview(p.image!)}
                    className="rounded-lg border border-border overflow-hidden hover:opacity-80 transition-opacity"
                    title="View screenshot"
                  >
                    <Image
                      src={p.image}
                      alt="Screenshot"
                      width={40}
                      height={40}
                      className="size-10 object-cover"
                    />
                  </button>
                ) : (
                  <span className="text-xs text-muted-foreground">—</span>
                )}
              </div>

              <span
                className={`text-xs px-2.5 py-1 rounded-full font-medium whitespace-nowrap ${
                  STATUS_STYLES[p.status] ?? "bg-muted text-muted-foreground"
                }`}
              >
                {STATUS_LABELS[p.status] ?? p.status}
              </span>

              <div className="flex items-center gap-1.5">
                {p.status === "pending" && (
                  <>
                    <button
                      onClick={() => setConfirm({ payment: p, nextStatus: "processing" })}
                      title="Mark as Processing"
                      className="flex size-7 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 transition-colors"
                    >
                      <Clock className="size-3.5" />
                    </button>
                    <button
                      onClick={() => setConfirm({ payment: p, nextStatus: "approved" })}
                      title="Approve"
                      className="flex size-7 items-center justify-center rounded-lg bg-green-500/10 text-green-600 hover:bg-green-500/20 transition-colors"
                    >
                      <Check className="size-3.5" />
                    </button>
                    <button
                      onClick={() => setConfirm({ payment: p, nextStatus: "rejected" })}
                      title="Reject"
                      className="flex size-7 items-center justify-center rounded-lg bg-red-500/10 text-red-600 hover:bg-red-500/20 transition-colors"
                    >
                      <Ban className="size-3.5" />
                    </button>
                  </>
                )}
                {p.status === "processing" && (
                  <>
                    <button
                      onClick={() => setConfirm({ payment: p, nextStatus: "approved" })}
                      title="Approve"
                      className="flex size-7 items-center justify-center rounded-lg bg-green-500/10 text-green-600 hover:bg-green-500/20 transition-colors"
                    >
                      <Check className="size-3.5" />
                    </button>
                    <button
                      onClick={() => setConfirm({ payment: p, nextStatus: "rejected" })}
                      title="Reject"
                      className="flex size-7 items-center justify-center rounded-lg bg-red-500/10 text-red-600 hover:bg-red-500/20 transition-colors"
                    >
                      <Ban className="size-3.5" />
                    </button>
                  </>
                )}
                {(p.status === "approved" || p.status === "rejected") && (
                  <span className="text-xs text-muted-foreground">Done</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {confirm && (
        <ConfirmModal
          payment={confirm.payment}
          nextStatus={confirm.nextStatus}
          onConfirm={() => handleStatusChange(confirm.nextStatus)}
          onCancel={() => setConfirm(null)}
          saving={saving}
        />
      )}

      {imagePreview && (
        <ImageModal src={imagePreview} onClose={() => setImagePreview(null)} />
      )}
    </div>
  )
}
