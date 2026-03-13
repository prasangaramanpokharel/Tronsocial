"use client"

import { useEffect, useState } from "react"
import { Users, Ticket, CreditCard, AlertCircle, Banknote } from "lucide-react"
import Link from "next/link"

interface Stats {
  totalUsers: number
  totalTickets: number
  activeEnrollments: number
  openTickets: number
  pendingPayments: number
}

function StatCard({
  label,
  value,
  icon: Icon,
  href,
  accent,
}: {
  label: string
  value: number | null
  icon: React.ElementType
  href: string
  accent?: string
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col gap-3 rounded-xl border border-border bg-card p-5 hover:border-primary/50 hover:shadow-sm transition-all"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <div className={`flex size-9 items-center justify-center rounded-lg ${accent ?? "bg-primary/10"}`}>
          <Icon className="size-4 text-primary" />
        </div>
      </div>
      <p className="text-3xl font-bold tracking-tight">
        {value === null ? <span className="animate-pulse text-muted-foreground">—</span> : value.toLocaleString()}
      </p>
    </Link>
  )
}

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch("/api/v1/admin/stats")
      .then((r) => r.json())
      .then(setStats)
      .catch(() => setError("Failed to load stats"))
  }, [])

  return (
    <div className="flex flex-col gap-8 p-6 max-w-5xl mx-auto w-full">
      <div>
        <h1 className="text-2xl font-bold">Admin Overview</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Platform summary — users, tickets, and subscription enrollments.
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          label="Total Users"
          value={stats?.totalUsers ?? null}
          icon={Users}
          href="/admin/users"
        />
        <StatCard
          label="Active Subscriptions"
          value={stats?.activeEnrollments ?? null}
          icon={CreditCard}
          href="/admin/subscriptions"
          accent="bg-green-500/10"
        />
        <StatCard
          label="Pending Payments"
          value={stats?.pendingPayments ?? null}
          icon={Banknote}
          href="/admin/payments?status=pending"
          accent="bg-yellow-500/10"
        />
        <StatCard
          label="Total Tickets"
          value={stats?.totalTickets ?? null}
          icon={Ticket}
          href="/admin/tickets"
          accent="bg-blue-500/10"
        />
        <StatCard
          label="Open Tickets"
          value={stats?.openTickets ?? null}
          icon={AlertCircle}
          href="/admin/tickets?status=open"
          accent="bg-orange-500/10"
        />
      </div>

      <div>
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
          Quick Actions
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[
            { label: "Manage Subscriptions", href: "/admin/subscriptions", desc: "Create and edit subscription plans" },
            { label: "Manage Features",      href: "/admin/features",      desc: "Define feature flags and endpoints" },
            { label: "Review Payments",      href: "/admin/payments",      desc: "Approve or process manual payments" },
            { label: "Review Tickets",       href: "/admin/tickets",       desc: "Respond to open support tickets" },
            { label: "Manage Users",         href: "/admin/users",         desc: "View users and change their roles" },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex flex-col gap-1 rounded-xl border border-border bg-card px-5 py-4 hover:border-primary/50 hover:shadow-sm transition-all"
            >
              <span className="font-medium text-sm">{item.label}</span>
              <span className="text-xs text-muted-foreground">{item.desc}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
