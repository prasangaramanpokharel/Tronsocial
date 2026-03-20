"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import Image from "next/image"
import { AlertCircle, Plus, Pencil, Trash2, X, Upload, ToggleLeft, ToggleRight } from "lucide-react"
import { SecureImage } from "@/components/ui/secure-image"

function methodIcon(name: string): string {
  const n = name.toLowerCase()
  if (n.includes("esewa")) return "/images/payment/esewa.png"
  if (n.includes("fonepay")) return "/images/payment/fonepay.png"
  return "/images/payment/bank.png"
}

interface PaymentMethod {
  id: string
  name: string
  status: "active" | "inactive"
  qrPath: string | null
  bankName: string | null
  accountName: string | null
  accountNumber: string | null
  instructions: string | null
  createdAt: string
}

interface FormState {
  name: string
  status: "active" | "inactive"
  bankName: string
  accountName: string
  accountNumber: string
  instructions: string
  qrFile: File | null
  qrPreview: string | null
}

const EMPTY_FORM: FormState = {
  name: "",
  status: "active",
  bankName: "",
  accountName: "",
  accountNumber: "",
  instructions: "",
  qrFile: null,
  qrPreview: null,
}

function MethodModal({
  method,
  onSave,
  onClose,
  saving,
  error,
}: {
  method: PaymentMethod | null
  onSave: (form: FormState) => void
  onClose: () => void
  saving: boolean
  error: string | null
}) {
  const [form, setForm] = useState<FormState>(
    method
      ? {
          name: method.name,
          status: method.status,
          bankName: method.bankName ?? "",
          accountName: method.accountName ?? "",
          accountNumber: method.accountNumber ?? "",
          instructions: method.instructions ?? "",
          qrFile: null,
          qrPreview: method.qrPath ?? null,
        }
      : EMPTY_FORM
  )
  const fileRef = useRef<HTMLInputElement>(null)

  const set = (k: keyof FormState, v: unknown) =>
    setForm((f) => ({ ...f, [k]: v }))

  const handleQr = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    if (!file) return
    set("qrFile", file)
    set("qrPreview", URL.createObjectURL(file))
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-background shadow-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-border px-6 py-4 shrink-0">
          <h2 className="font-semibold text-base">
            {method ? "Edit Payment Method" : "Add Payment Method"}
          </h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              <AlertCircle className="size-3.5 shrink-0" />
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-medium">Name *</label>
            <input
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g. eSewa, Fonepay, Bank Transfer"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium">Status</label>
            <div className="flex gap-2">
              {(["active", "inactive"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => set("status", s)}
                  className={`flex-1 rounded-lg border px-3 py-2 text-xs font-medium capitalize transition-colors ${
                    form.status === s
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-border text-muted-foreground hover:border-primary/40"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border p-4 space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Bank / Wallet Details</p>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Bank Name</label>
              <input
                value={form.bankName}
                onChange={(e) => set("bankName", e.target.value)}
                placeholder="e.g. Himalayan Bank"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Account Name</label>
              <input
                value={form.accountName}
                onChange={(e) => set("accountName", e.target.value)}
                placeholder="e.g. SMMAssistant Pvt Ltd"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Account Number / Wallet ID</label>
              <input
                value={form.accountNumber}
                onChange={(e) => set("accountNumber", e.target.value)}
                placeholder="e.g. 9800000000"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium">Instructions</label>
              <textarea
                value={form.instructions}
                onChange={(e) => set("instructions", e.target.value)}
                rows={2}
                placeholder="Payment instructions shown to users…"
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium">QR Code Image</label>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleQr} />
            {form.qrPreview ? (
              <div className="relative w-fit">
                <div className="rounded-xl bg-white border border-border p-3">
                  {form.qrFile ? (
                    <Image
                      src={form.qrPreview}
                      alt="QR preview"
                      width={120}
                      height={120}
                      className="object-contain"
                    />
                  ) : (
                    <SecureImage
                      src={form.qrPreview}
                      alt="QR preview"
                      width={120}
                      height={120}
                      className="object-contain"
                    />
                  )}
                </div>
                <button
                  onClick={() => { set("qrFile", null); set("qrPreview", null) }}
                  className="absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground"
                >
                  <X className="size-3" />
                </button>
                <button
                  onClick={() => fileRef.current?.click()}
                  className="mt-1.5 text-xs text-primary underline underline-offset-2"
                >
                  Change
                </button>
              </div>
            ) : (
              <button
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-2 rounded-xl border border-dashed border-border px-4 py-3 text-xs text-muted-foreground hover:border-primary/40 hover:text-foreground transition-colors"
              >
                <Upload className="size-3.5" />
                Upload QR image
              </button>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-border px-6 py-4 shrink-0">
          <button
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted/50 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave(form)}
            disabled={saving || !form.name.trim()}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {saving ? "Saving…" : method ? "Save Changes" : "Add Method"}
          </button>
        </div>
      </div>
    </div>
  )
}

function DeleteModal({
  method,
  onConfirm,
  onCancel,
  saving,
}: {
  method: PaymentMethod
  onConfirm: () => void
  onCancel: () => void
  saving: boolean
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-background shadow-xl">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="font-semibold text-base">Delete Payment Method</h2>
          <button onClick={onCancel} className="text-muted-foreground hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>
        <div className="px-6 py-5 space-y-4">
          <p className="text-sm text-muted-foreground">
            Delete <span className="font-semibold text-foreground">{method.name}</span>? This will also remove its QR code and bank details. This action cannot be undone.
          </p>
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
              className="rounded-lg bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground hover:bg-destructive/90 disabled:opacity-60 transition-colors"
            >
              {saving ? "Deleting…" : "Delete"}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function AdminPaymentMethodsPage() {
  const [methods, setMethods] = useState<PaymentMethod[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [modalMode, setModalMode] = useState<"add" | "edit" | null>(null)
  const [editTarget, setEditTarget] = useState<PaymentMethod | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<PaymentMethod | null>(null)
  const [saving, setSaving] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const r = await fetch("/api/v1/admin/payment-methods", {
        credentials: "include"
      })
      if (!r.ok) throw new Error("Failed to load")
      setMethods(await r.json())
    } catch {
      setError("Failed to load payment methods.")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const buildFormData = (form: FormState) => {
    const fd = new FormData()
    fd.append("name", form.name.trim())
    fd.append("status", form.status)
    if (form.bankName) fd.append("bankName", form.bankName.trim())
    if (form.accountName) fd.append("accountName", form.accountName.trim())
    if (form.accountNumber) fd.append("accountNumber", form.accountNumber.trim())
    if (form.instructions) fd.append("instructions", form.instructions.trim())
    if (form.qrFile) fd.append("qr", form.qrFile)
    return fd
  }

  const handleSave = async (form: FormState) => {
    setSaving(true)
    setModalError(null)
    try {
      const isEdit = modalMode === "edit" && editTarget
      const url = isEdit
        ? `/api/v1/admin/payment-methods/${editTarget!.id}`
        : "/api/v1/admin/payment-methods"
      const r = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        body: buildFormData(form),
        credentials: "include"
      })
      if (!r.ok) {
        const d = await r.json().catch(() => ({}))
        throw new Error(d.message ?? "Failed to save")
      }
      setModalMode(null)
      setEditTarget(null)
      await load()
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setSaving(true)
    try {
      const r = await fetch(`/api/v1/admin/payment-methods/${deleteTarget.id}`, {
        method: "DELETE",
        credentials: "include"
      })
      if (!r.ok) throw new Error("Failed to delete")
      setDeleteTarget(null)
      await load()
    } catch {
      setError("Failed to delete payment method.")
      setDeleteTarget(null)
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (m: PaymentMethod) => {
    const next = m.status === "active" ? "inactive" : "active"
    try {
      const r = await fetch(`/api/v1/admin/payment-methods/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
        credentials: "include"
      })
      if (!r.ok) throw new Error()
      setMethods((prev) => prev.map((x) => x.id === m.id ? { ...x, status: next } : x))
    } catch {
      setError("Failed to update status.")
    }
  }

  return (
    <div className="flex flex-col gap-6 p-6 max-w-4xl mx-auto w-full">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Payment Methods</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage payment options shown to users during checkout.
          </p>
        </div>
        <button
          onClick={() => { setModalMode("add"); setEditTarget(null); setModalError(null) }}
          className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors shrink-0"
        >
          <Plus className="size-4" />
          Add Method
        </button>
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
            <div key={i} className="h-20 rounded-xl border border-border bg-muted/30 animate-pulse" />
          ))}
        </div>
      ) : methods.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
          No payment methods yet. Add one to get started.
        </div>
      ) : (
        <div className="rounded-2xl border border-border overflow-hidden">
          {methods.map((m, i) => (
            <div
              key={m.id}
              className={`flex items-center gap-4 px-5 py-4 hover:bg-muted/20 transition-colors ${
                i < methods.length - 1 ? "border-b border-border" : ""
              }`}
            >
              <div className="flex size-10 items-center justify-center rounded-xl bg-white border border-border shrink-0">
                <Image
                  src={methodIcon(m.name)}
                  alt={m.name}
                  width={28}
                  height={28}
                  className="object-contain"
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold truncate">{m.name}</p>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    m.status === "active"
                      ? "bg-green-500/10 text-green-600"
                      : "bg-muted text-muted-foreground"
                  }`}>
                    {m.status}
                  </span>
                </div>
                <div className="flex flex-wrap gap-x-3 mt-0.5">
                  {m.bankName && (
                    <span className="text-xs text-muted-foreground">{m.bankName}</span>
                  )}
                  {m.accountNumber && (
                    <span className="text-xs font-mono text-muted-foreground">{m.accountNumber}</span>
                  )}
                  {m.accountName && (
                    <span className="text-xs text-muted-foreground">{m.accountName}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => handleToggle(m)}
                  title={m.status === "active" ? "Deactivate" : "Activate"}
                  className="flex size-8 items-center justify-center rounded-lg hover:bg-muted/50 transition-colors text-muted-foreground hover:text-foreground"
                >
                  {m.status === "active"
                    ? <ToggleRight className="size-4 text-green-600" />
                    : <ToggleLeft className="size-4" />}
                </button>
                <button
                  onClick={() => { setEditTarget(m); setModalMode("edit"); setModalError(null) }}
                  title="Edit"
                  className="flex size-8 items-center justify-center rounded-lg hover:bg-muted/50 transition-colors text-muted-foreground hover:text-foreground"
                >
                  <Pencil className="size-3.5" />
                </button>
                <button
                  onClick={() => setDeleteTarget(m)}
                  title="Delete"
                  className="flex size-8 items-center justify-center rounded-lg hover:bg-destructive/10 transition-colors text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {(modalMode === "add" || modalMode === "edit") && (
        <MethodModal
          method={modalMode === "edit" ? editTarget : null}
          onSave={handleSave}
          onClose={() => { setModalMode(null); setEditTarget(null) }}
          saving={saving}
          error={modalError}
        />
      )}

      {deleteTarget && (
        <DeleteModal
          method={deleteTarget}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
          saving={saving}
        />
      )}
    </div>
  )
}
