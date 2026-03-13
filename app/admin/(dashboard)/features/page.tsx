"use client"

import { useEffect, useState, useCallback } from "react"
import { Plus, Pencil, Trash2, AlertCircle, X } from "lucide-react"
import { Feature, CreateFeaturePayload, UpdateFeaturePayload } from "@/types/subscription"
import { apiFetch } from "@/lib/admin-fetch"

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-background shadow-xl">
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

function FeatureForm({
  initial,
  onSave,
  onClose,
}: {
  initial?: Feature
  onSave: () => void
  onClose: () => void
}) {
  const [name, setName] = useState(initial?.name ?? "")
  const [endpoint, setEndpoint] = useState(initial?.endpoint ?? "")
  const [description, setDescription] = useState(initial?.description ?? "")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const payload: CreateFeaturePayload & UpdateFeaturePayload = {
        name,
        endpoint,
        description: description || undefined,
      }
      if (initial) {
        await apiFetch(`/api/v1/admin/features/${initial.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      } else {
        await apiFetch("/api/v1/admin/features", {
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

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-medium text-muted-foreground">Name *</label>
        <input
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          placeholder="e.g. Schedule Posts"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-medium text-muted-foreground">Endpoint key *</label>
        <input
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono outline-none focus:ring-2 focus:ring-primary/30"
          value={endpoint}
          onChange={(e) => setEndpoint(e.target.value.toLowerCase().replace(/\s+/g, ":"))}
          required
          placeholder="e.g. post:schedule"
        />
        <p className="text-xs text-muted-foreground">Machine-readable key used for feature gating. Lowercase, colon-separated.</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-medium text-muted-foreground">Description</label>
        <textarea
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30 resize-none"
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What does this feature do?"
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
          {saving ? "Saving…" : initial ? "Save Changes" : "Create Feature"}
        </button>
      </div>
    </form>
  )
}

export default function AdminFeaturesPage() {
  const [features, setFeatures] = useState<Feature[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modal, setModal] = useState<"create" | Feature | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await apiFetch<Feature[]>("/api/v1/admin/features")
      setFeatures(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const handleDelete = async (id: string) => {
    if (deleteConfirm !== id) {
      setDeleteConfirm(id)
      return
    }
    setDeleteConfirm(null)
    setDeleting(id)
    try {
      await apiFetch(`/api/v1/admin/features/${id}`, { method: "DELETE" })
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
          <h1 className="text-2xl font-bold">Features</h1>
          <p className="text-muted-foreground text-sm mt-1">Define feature flags used to gate functionality per plan.</p>
        </div>
        <button
          onClick={() => setModal("create")}
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <Plus className="size-4" />
          New Feature
        </button>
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
      ) : features.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center text-muted-foreground text-sm">
          No features defined yet.
        </div>
      ) : (
        <div className="rounded-xl border border-border overflow-hidden divide-y divide-border">
          <div className="grid grid-cols-[1fr_1fr_2fr_auto] gap-4 px-4 py-2.5 bg-muted/40 text-xs font-medium text-muted-foreground uppercase tracking-wide">
            <span>Name</span>
            <span>Endpoint</span>
            <span>Description</span>
            <span></span>
          </div>
          {features.map((f) => (
            <div key={f.id} className="grid grid-cols-[1fr_1fr_2fr_auto] gap-4 px-4 py-3 items-center bg-card hover:bg-muted/20 transition-colors">
              <span className="text-sm font-medium">{f.name}</span>
              <span className="text-xs font-mono text-muted-foreground">{f.endpoint}</span>
              <span className="text-xs text-muted-foreground truncate">{f.description ?? "—"}</span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setModal(f)}
                  className="p-1.5 rounded-lg hover:bg-muted/60 text-muted-foreground transition-colors"
                  title="Edit"
                >
                  <Pencil className="size-3.5" />
                </button>
                <button
                  onClick={() => handleDelete(f.id)}
                  disabled={deleting === f.id}
                  className={`p-1.5 rounded-lg transition-colors disabled:opacity-40 ${
                    deleteConfirm === f.id
                      ? "bg-destructive/10 text-destructive hover:bg-destructive/20"
                      : "hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                  }`}
                  title={deleteConfirm === f.id ? "Click again to confirm delete" : "Delete"}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <Modal
          title={modal === "create" ? "Create Feature" : `Edit — ${(modal as Feature).name}`}
          onClose={() => setModal(null)}
        >
          <FeatureForm
            initial={modal === "create" ? undefined : (modal as Feature)}
            onSave={() => { setModal(null); load() }}
            onClose={() => setModal(null)}
          />
        </Modal>
      )}
    </div>
  )
}
