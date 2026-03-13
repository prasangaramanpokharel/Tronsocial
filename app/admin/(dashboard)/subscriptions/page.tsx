"use client"

import { useEffect, useState, useCallback } from "react"
import { Plus, Pencil, Trash2, AlertCircle, Check, X, ChevronDown, ChevronUp } from "lucide-react"
import { SubscriptionWithFeatures, Feature, CreateSubscriptionPayload, UpdateSubscriptionPayload } from "@/types/subscription"
import { apiFetch } from "@/lib/admin/fetch"

function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-border bg-background shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="font-semibold text-base">{title}</h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  )
}

function PlanForm({
  initial,
  allFeatures,
  onSave,
  onClose,
}: {
  initial?: SubscriptionWithFeatures
  allFeatures: Feature[]
  onSave: () => void
  onClose: () => void
}) {
  const [name, setName] = useState(initial?.name ?? "")
  const [description, setDescription] = useState(initial?.description ?? "")
  const [price, setPrice] = useState(String(initial?.price ?? "0"))
  const [sortOrder, setSortOrder] = useState(String(initial?.sortOrder ?? "0"))
  const [selectedFeatureIds, setSelectedFeatureIds] = useState<Set<string>>(
    new Set(initial?.features.map((f) => f.id) ?? [])
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const toggleFeature = (id: string) => {
    setSelectedFeatureIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const payload: CreateSubscriptionPayload & UpdateSubscriptionPayload = {
        name,
        description: description || undefined,
        price: Number(price),
        sortOrder: Number(sortOrder),
        featureIds: Array.from(selectedFeatureIds),
      }
      if (initial) {
        await apiFetch(`/api/v1/admin/subscriptions/${initial.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      } else {
        await apiFetch("/api/v1/admin/subscriptions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      }
      onSave()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save")
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {error && (
        <div className="flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5 col-span-2">
          <label className="text-xs font-medium text-muted-foreground">Name *</label>
          <input
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            placeholder="e.g. Pro"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">Price (NPR) *</label>
          <input
            type="number"
            min="0"
            step="1"
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">Sort Order</label>
          <input
            type="number"
            min="0"
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5 col-span-2">
          <label className="text-xs font-medium text-muted-foreground">Description</label>
          <textarea
            className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30 resize-none"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description of the plan"
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-medium text-muted-foreground block mb-2">Features</label>
        <div className="rounded-lg border border-border divide-y divide-border max-h-52 overflow-y-auto">
          {allFeatures.length === 0 && (
            <p className="px-3 py-2 text-xs text-muted-foreground">No features defined yet.</p>
          )}
          {allFeatures.map((f) => (
            <label
              key={f.id}
              className="flex items-center gap-3 px-3 py-2.5 hover:bg-muted/40 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={selectedFeatureIds.has(f.id)}
                onChange={() => toggleFeature(f.id)}
                className="accent-primary"
              />
              <div>
                <p className="text-sm font-medium">{f.name}</p>
                <p className="text-xs text-muted-foreground font-mono">{f.endpoint}</p>
              </div>
            </label>
          ))}
        </div>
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
          {saving ? "Saving…" : initial ? "Save Changes" : "Create Plan"}
        </button>
      </div>
    </form>
  )
}

export default function AdminSubscriptionsPage() {
  const [plans, setPlans] = useState<SubscriptionWithFeatures[]>([])
  const [features, setFeatures] = useState<Feature[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modal, setModal] = useState<"create" | SubscriptionWithFeatures | null>(null)
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [deleting, setDeleting] = useState<string | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [plansData, featuresData] = await Promise.all([
        apiFetch<SubscriptionWithFeatures[]>("/api/v1/admin/subscriptions"),
        apiFetch<Feature[]>("/api/v1/admin/features"),
      ])
      setPlans(plansData)
      setFeatures(featuresData)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleDelete = async (id: string) => {
    if (deleteConfirm !== id) {
      setDeleteConfirm(id)
      return
    }
    setDeleteConfirm(null)
    setDeleting(id)
    try {
      await apiFetch(`/api/v1/admin/subscriptions/${id}`, { method: "DELETE" })
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete")
    } finally {
      setDeleting(null)
    }
  }

  return (
    <div className="flex flex-col gap-6 p-6 max-w-4xl mx-auto w-full">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Subscriptions</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage subscription plans and their features.</p>
        </div>
        <button
          onClick={() => setModal("create")}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Plus className="size-4" />
          New Plan
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl border border-border bg-muted/30 animate-pulse" />
          ))}
        </div>
      ) : plans.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center text-muted-foreground text-sm">
          No subscription plans yet. Create one to get started.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {plans.map((plan) => {
            const isExpanded = expanded.has(plan.id)
            return (
              <div key={plan.id} className="rounded-xl border border-border bg-card overflow-hidden">
                <div className="flex items-center gap-4 px-5 py-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">{plan.name}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${plan.isActive ? "bg-green-500/10 text-green-600" : "bg-muted text-muted-foreground"}`}>
                        {plan.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                    {plan.description && (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">{plan.description}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold">रू {Number(plan.price).toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">per month</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => toggleExpand(plan.id)}
                      className="p-1.5 rounded-lg hover:bg-muted/50 text-muted-foreground transition-colors"
                      title="Toggle features"
                    >
                      {isExpanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                    </button>
                    <button
                      onClick={() => setModal(plan)}
                      className="p-1.5 rounded-lg hover:bg-muted/50 text-muted-foreground transition-colors"
                      title="Edit"
                    >
                      <Pencil className="size-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(plan.id)}
                      disabled={deleting === plan.id}
                      className={`p-1.5 rounded-lg transition-colors disabled:opacity-40 ${
                        deleteConfirm === plan.id
                          ? "bg-destructive/10 text-destructive hover:bg-destructive/20"
                          : "hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                      }`}
                      title={deleteConfirm === plan.id ? "Click again to confirm delete" : "Delete"}
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-border px-5 py-3 bg-muted/20">
                    {plan.features.length === 0 ? (
                      <p className="text-xs text-muted-foreground">No features assigned to this plan.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {plan.features.map((f) => (
                          <span
                            key={f.id}
                            className="flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium"
                          >
                            <Check className="size-3 text-green-500" />
                            {f.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {modal && (
        <Modal
          title={modal === "create" ? "Create Plan" : `Edit — ${(modal as SubscriptionWithFeatures).name}`}
          onClose={() => setModal(null)}
        >
          <PlanForm
            initial={modal === "create" ? undefined : (modal as SubscriptionWithFeatures)}
            allFeatures={features}
            onSave={() => { setModal(null); load() }}
            onClose={() => setModal(null)}
          />
        </Modal>
      )}
    </div>
  )
}
