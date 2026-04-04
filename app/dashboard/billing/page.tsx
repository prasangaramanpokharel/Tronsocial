"use client"

import { useEffect, useState } from "react"
import { AlertCircle, Receipt } from "lucide-react"
import Link from "next/link"

interface Payment {
  id: string
  planName: string
  paymentMethodName: string | null
  txId: string | null
  amount: number
  image: string | null
  status: "pending" | "processing" | "approved" | "rejected"
  createdAt: string
}

const STATUS_STYLES: Record<string, string> = {
  pending:    "bg-orange-500/10 text-orange-600",
  processing: "bg-blue-500/10 text-blue-600",
  approved:   "bg-green-500/10 text-green-600",
  rejected:   "bg-red-500/10 text-red-600",
}

export default function BillingPage() {
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/v1/payments", { credentials: "include" })
        if (!r.ok) throw new Error("Failed to load")
        const data = await r.json()
        setPayments(Array.isArray(data) ? data : [])
      } catch {
        setError("Failed to load payment history.")
      } finally {
        setLoading(false)
      }
    })()
  }, [])

  return (
    <div className="p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Billing History</h1>
            <p className="text-muted-foreground text-sm mt-0.5">Your past and pending payments</p>
          </div>
          <Link
            href="/dashboard/settings"
            className="text-sm text-primary underline underline-offset-2"
          >
            Manage plan
          </Link>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-xl border border-border bg-muted/30 animate-pulse" />
            ))}
          </div>
        ) : payments.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border py-16 text-center">
            <Receipt className="size-8 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">No payment history yet.</p>
            <Link
              href="/dashboard/settings"
              className="text-sm text-primary underline underline-offset-2"
            >
              View available plans
            </Link>
          </div>
        ) : (
          <div className="rounded-2xl border border-border overflow-hidden">
            <div className="grid grid-cols-[1fr_auto_auto_auto] gap-4 px-4 py-2.5 bg-muted/40 text-xs font-medium text-muted-foreground uppercase tracking-wide border-b border-border">
              <span>Plan</span>
              <span>Method</span>
              <span>Amount</span>
              <span>Status</span>
            </div>
            {payments.map((p) => (
              <div
                key={p.id}
                className="grid grid-cols-[1fr_auto_auto_auto] gap-4 px-4 py-3.5 items-center border-b border-border last:border-0 hover:bg-muted/20 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{p.planName}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {new Date(p.createdAt).toLocaleDateString()}
                    {p.txId && <span className="ml-2 font-mono">#{p.txId}</span>}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">{p.paymentMethodName ?? "—"}</span>
                <span className="text-sm font-semibold">रू {Number(p.amount).toLocaleString()}</span>
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium capitalize ${STATUS_STYLES[p.status] ?? "bg-muted text-muted-foreground"}`}>
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        )}

        {payments.some((p) => p.status === "approved") && (
          <div className="flex items-start gap-3 rounded-xl border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-700 dark:text-green-400">
            <span>Your plan is active. Thank you for your payment!</span>
          </div>
        )}
        {payments.some((p) => p.status === "rejected") && (
          <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="size-4 mt-0.5 shrink-0" />
            <span>
              One or more payments were rejected. Please{" "}
              <Link href="/dashboard/settings" className="underline underline-offset-2 font-medium">
                re-submit a new payment
              </Link>{" "}
              to activate your plan.
            </span>
          </div>
        )}
      </div>
    </div>
  )
}
