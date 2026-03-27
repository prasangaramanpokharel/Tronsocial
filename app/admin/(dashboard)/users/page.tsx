"use client"

import { useEffect, useState, useCallback } from "react"
import { AlertCircle, Search, ChevronDown, KeyRound, X } from "lucide-react"
import { useDebounce } from "@/hooks/ui/ui"
import { SecureImage } from "@/components/ui/secure-image"

interface AdminUser {
  id: string
  email: string
  name: string
  avatarUrl: string | null
  role: string
  createdAt: string
  subscription: { id: string; name: string; price: number } | null
}

interface PlanOption {
  id: string
  name: string
  price: number
}

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const r = await fetch(url, options)
  if (!r.ok) {
    const body = await r.json().catch(() => ({}))
    throw new Error(body.message ?? `HTTP ${r.status}`)
  }
  if (r.status === 204) return undefined as unknown as T
  return r.json()
}

const ROLE_COLORS: Record<string, string> = {
  owner: "bg-purple-500/10 text-purple-600",
  admin: "bg-blue-500/10 text-blue-600",
  member: "bg-muted text-muted-foreground",
}

function ResetPasswordModal({
  user,
  onClose,
}: {
  user: AdminUser
  onClose: () => void
}) {
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 8) {
      setError("Password must be at least 8 characters.")
      return
    }
    if (password !== confirm) {
      setError("Passwords do not match.")
      return
    }
    setSaving(true)
    setError(null)
    try {
      await apiFetch(`/api/v1/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      })
      setSuccess(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset password")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-background shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2 className="font-semibold text-base">Reset Password</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{user.name} · {user.email}</p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>
        <div className="px-6 py-5">
          {success ? (
            <div className="text-center space-y-4">
              <div className="flex items-center justify-center size-12 rounded-full bg-green-500/10 mx-auto">
                <KeyRound className="size-6 text-green-600" />
              </div>
              <div>
                <p className="text-sm font-medium">Password reset successfully</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  The user can now log in with their new password.
                </p>
              </div>
              <button
                onClick={onClose}
                className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {error && (
                <div className="flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  <AlertCircle className="size-4 shrink-0" />
                  {error}
                </div>
              )}

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">New Password</label>
                <input
                  type="password"
                  className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  required
                  minLength={8}
                  autoFocus
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-muted-foreground">Confirm Password</label>
                <input
                  type="password"
                  className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Re-enter password"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted/50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60 transition-colors"
                >
                  {saving ? "Saving…" : "Reset Password"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

function UserRow({
  user,
  plans,
  onRoleChange,
  onPlanChange,
  onResetPassword,
  onError,
}: {
  user: AdminUser
  plans: PlanOption[]
  onRoleChange: (id: string, role: string) => void
  onPlanChange: (id: string, sub: AdminUser["subscription"]) => void
  onResetPassword: (user: AdminUser) => void
  onError: (msg: string) => void
}) {
  const [roleOpen, setRoleOpen] = useState(false)
  const [planOpen, setPlanOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  const handleRole = async (role: string) => {
    setRoleOpen(false)
    if (role === user.role) return
    setSaving(true)
    try {
      await apiFetch(`/api/v1/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      })
      onRoleChange(user.id, role)
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to change role")
    } finally {
      setSaving(false)
    }
  }

  const handlePlan = async (planId: string | null) => {
    setPlanOpen(false)
    setSaving(true)
    try {
      await apiFetch(`/api/v1/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subscriptionId: planId }),
      })
      const matched = planId ? (plans.find((p) => p.id === planId) ?? null) : null
      onPlanChange(user.id, matched ? { id: matched.id, name: matched.name, price: matched.price } : null)
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to change plan")
    } finally {
      setSaving(false)
    }
  }

  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)

  return (
    <div className="grid grid-cols-[auto_1fr_auto_auto_auto_auto] gap-3 px-4 py-3 items-center bg-card hover:bg-muted/20 transition-colors border-b border-border last:border-0">
      <div className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold shrink-0">
        {user.avatarUrl ? (
          <SecureImage 
            src={user.avatarUrl} 
            alt={user.name} 
            width={32} 
            height={32} 
            className="size-8 rounded-full object-cover" 
          />
        ) : (
          initials
        )}
      </div>

      <div className="min-w-0">
        <p className="text-sm font-medium truncate">{user.name}</p>
        <p className="text-xs text-muted-foreground truncate">{user.email}</p>
      </div>

      <div className="relative">
        <button
          onClick={() => setPlanOpen((p) => !p)}
          disabled={saving || plans.length === 0}
          className="flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium bg-muted text-muted-foreground hover:opacity-80 transition-opacity disabled:opacity-40"
        >
          {user.subscription?.name ?? "No plan"}
          <ChevronDown className="size-3" />
        </button>
        {planOpen && (
          <div className="absolute right-0 top-8 z-10 w-36 rounded-xl border border-border bg-background shadow-lg overflow-hidden">
            <button
              onClick={() => handlePlan(null)}
              className={`w-full text-left px-4 py-2 text-xs hover:bg-muted/50 transition-colors ${!user.subscription ? "font-semibold" : ""}`}
            >
              No plan
            </button>
            {plans.map((p) => (
              <button
                key={p.id}
                onClick={() => handlePlan(p.id)}
                className={`w-full text-left px-4 py-2 text-xs hover:bg-muted/50 transition-colors ${user.subscription?.id === p.id ? "font-semibold" : ""}`}
              >
                {p.name}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative">
        <button
          onClick={() => setRoleOpen((p) => !p)}
          disabled={saving}
          className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded-full font-medium ${ROLE_COLORS[user.role] ?? "bg-muted text-muted-foreground"} hover:opacity-80 transition-opacity disabled:opacity-40`}
        >
          {user.role}
          <ChevronDown className="size-3" />
        </button>
        {roleOpen && (
          <div className="absolute right-0 top-8 z-10 w-32 rounded-xl border border-border bg-background shadow-lg overflow-hidden">
            {["owner", "admin", "member"].map((r) => (
              <button
                key={r}
                onClick={() => handleRole(r)}
                className={`w-full text-left px-4 py-2 text-xs hover:bg-muted/50 transition-colors ${r === user.role ? "font-semibold" : ""}`}
              >
                {r}
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        onClick={() => onResetPassword(user)}
        title="Reset password"
        className="p-1.5 rounded-lg hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors"
      >
        <KeyRound className="size-3.5" />
      </button>

      <time className="text-xs text-muted-foreground shrink-0">
        {new Date(user.createdAt).toLocaleDateString()}
      </time>
    </div>
  )
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [plans, setPlans] = useState<PlanOption[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null)
  const limit = 20

  const debouncedSearch = useDebounce(search, 300)

  useEffect(() => {
    apiFetch<Array<{ id: string; name: string; price: number }>>("/api/v1/admin/subscriptions")
      .then((data) => setPlans(data.map((s) => ({ id: s.id, name: s.name, price: s.price }))))
      .catch(() => {})
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) })
      if (debouncedSearch) params.set("q", debouncedSearch)
      const data = await apiFetch<{ users: AdminUser[]; total: number }>(
        `/api/v1/admin/users?${params}`
      )
      setUsers(data.users)
      setTotal(data.total)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [page, debouncedSearch])

  useEffect(() => { load() }, [load])
  useEffect(() => { setPage(1) }, [debouncedSearch])

  const handleRoleChange = (id: string, role: string) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, role } : u)))
  }

  const handlePlanChange = (id: string, sub: AdminUser["subscription"]) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, subscription: sub } : u)))
  }

  const totalPages = Math.ceil(total / limit)

  return (
    <div className="flex flex-col gap-6 p-6 max-w-5xl mx-auto w-full">
      <div>
        <h1 className="text-2xl font-bold">Users</h1>
        <p className="text-muted-foreground text-sm mt-1">
          View all registered users and manage their roles, plans, and passwords.
        </p>
      </div>

      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email…"
            className="w-full rounded-lg border border-border bg-background pl-9 pr-4 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>
        <span className="text-xs text-muted-foreground">{total} user{total !== 1 ? "s" : ""}</span>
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
            <div key={i} className="h-14 rounded-xl border border-border bg-muted/30 animate-pulse" />
          ))}
        </div>
      ) : users.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center text-muted-foreground text-sm">
          No users found.
        </div>
      ) : (
        <div className="rounded-xl border border-border overflow-hidden">
          <div className="grid grid-cols-[auto_1fr_auto_auto_auto_auto] gap-3 px-4 py-2.5 bg-muted/40 text-xs font-medium text-muted-foreground uppercase tracking-wide border-b border-border">
            <span></span>
            <span>User</span>
            <span>Plan</span>
            <span>Role</span>
            <span>Pwd</span>
            <span>Joined</span>
          </div>
          {users.map((u) => (
            <UserRow
              key={u.id}
              user={u}
              plans={plans}
              onRoleChange={handleRoleChange}
              onPlanChange={handlePlanChange}
              onResetPassword={setResetTarget}
              onError={setError}
            />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted/50 disabled:opacity-40 transition-colors"
          >
            Previous
          </button>
          <span className="text-xs text-muted-foreground">Page {page} of {totalPages}</span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted/50 disabled:opacity-40 transition-colors"
          >
            Next
          </button>
        </div>
      )}

      {resetTarget && (
        <ResetPasswordModal
          user={resetTarget}
          onClose={() => setResetTarget(null)}
        />
      )}
    </div>
  )
}
