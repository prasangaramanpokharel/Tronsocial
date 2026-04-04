"use client"

import { useEffect, useState, useRef, Suspense } from "react"
import { useParams, useSearchParams, useRouter } from "next/navigation"
import Image from "next/image"
import { ArrowLeft, Upload, X, AlertCircle, CheckCircle2, Copy, Check } from "lucide-react"
import Link from "next/link"
import { SecureImage } from "@/components/ui/secure-image"

interface Plan {
  id: string
  name: string
  price: number
}

interface PaymentMethod {
  id: string
  name: string
  qrPath: string | null
  bankName: string | null
  accountName: string | null
  accountNumber: string | null
  instructions: string | null
}

export default function ManualPaymentPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    }>
      <ManualPaymentContent />
    </Suspense>
  )
}

function ManualPaymentContent() {
  const { planId } = useParams<{ planId: string }>()
  const searchParams = useSearchParams()
  const methodId = searchParams.get("methodId")
  const router = useRouter()

  const [plan, setPlan] = useState<Plan | null>(null)
  const [method, setMethod] = useState<PaymentMethod | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const [txId, setTxId] = useState("")
  const [screenshot, setScreenshot] = useState<File | null>(null)
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [copied, setCopied] = useState(false)

  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    (async () => {
      if (!methodId) {
        setLoadError("No payment method selected.")
        setLoading(false)
        return
      }

      try {
        const [plansRes, methodsRes] = await Promise.all([
          fetch("/api/v1/plans", { credentials: "include" }),
          fetch("/api/v1/payments/methods", { credentials: "include" }),
        ])

        if (!plansRes.ok) throw new Error(`Failed to load plans (${plansRes.status})`)
        if (!methodsRes.ok) throw new Error(`Failed to load payment methods (${methodsRes.status})`)

        const plans = await plansRes.json() as Plan[]
        const mets = await methodsRes.json() as PaymentMethod[]

        const foundPlan = plans.find((p) => p.id === planId) ?? null
        const foundMethod = mets.find((m) => m.id === methodId) ?? null
        if (!foundPlan) setLoadError("Plan not found.")
        else if (!foundMethod) setLoadError("Payment method not found.")
        else {
          setPlan(foundPlan)
          setMethod(foundMethod)
        }
      } catch {
        setLoadError("Failed to load payment data.")
      } finally {
        setLoading(false)
      }
    })()
  }, [planId, methodId])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    setScreenshot(file)
    if (file) {
      const url = URL.createObjectURL(file)
      setScreenshotPreview(url)
    } else {
      setScreenshotPreview(null)
    }
  }

  const clearFile = () => {
    setScreenshot(null)
    setScreenshotPreview(null)
    if (fileRef.current) fileRef.current.value = ""
  }

  const copyAccountNumber = async () => {
    if (!method?.accountNumber) return
    try {
      await navigator.clipboard.writeText(method.accountNumber)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {}
  }

  const handleSubmit = async () => {
    if (!plan || !method) return
    setSubmitting(true)
    setSubmitError(null)

    try {
      let imageUrl: string | undefined

      if (screenshot) {
        const form = new FormData()
        form.append("screenshot", screenshot)
        const upRes = await fetch("/api/v1/payments/upload", {
          method: "POST",
          credentials: "include",
          body: form,
        })
        if (!upRes.ok) {
          const d = await upRes.json().catch(() => ({}))
          throw new Error(d.message ?? "Screenshot upload failed")
        }
        const upData = await upRes.json()
        imageUrl = upData.url
      }

      const res = await fetch("/api/v1/payments", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subscriptionId: plan.id,
          paymentMethodId: method.id,
          txId: txId.trim() || undefined,
          amount: plan.price,
          image: imageUrl,
        }),
      })

      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d.message ?? "Failed to submit payment")
      }

      setSuccess(true)
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6">
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {loadError}
        </div>
        <Link href="/dashboard/settings" className="text-sm text-primary underline underline-offset-2">
          Back to settings
        </Link>
      </div>
    )
  }

  if (!plan || !method) return null

  if (success) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-6 p-6">
        <div className="flex size-16 items-center justify-center rounded-full bg-green-500/10">
          <CheckCircle2 className="size-8 text-green-600" />
        </div>
        <div className="text-center space-y-1">
          <h2 className="text-xl font-bold">Payment Submitted</h2>
          <p className="text-sm text-muted-foreground max-w-xs">
            Your payment is under review. You will be notified once it is approved.
          </p>
        </div>
        <button
          onClick={() => router.push("/dashboard")}
          className="rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          Go to Dashboard
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background p-4 sm:p-8">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex items-center gap-3">
          <Link
            href={`/dashboard/checkout/${planId}`}
            className="flex size-8 items-center justify-center rounded-lg border border-border hover:bg-muted/50 transition-colors"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold">Manual Payment</h1>
            <p className="text-xs text-muted-foreground">Transfer and submit your payment details</p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold">{method.name}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {method.bankName ?? "Transfer the exact amount shown"}
              </p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold">रू {plan.price.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">{plan.name} Plan</p>
            </div>
          </div>

          {(method.bankName || method.accountName || method.accountNumber) && (
            <div className="rounded-xl bg-muted/50 border border-border divide-y divide-border text-sm">
              {method.bankName && (
                <div className="flex justify-between px-3 py-2.5">
                  <span className="text-muted-foreground text-xs">Bank</span>
                  <span className="font-medium text-xs">{method.bankName}</span>
                </div>
              )}
              {method.accountName && (
                <div className="flex justify-between px-3 py-2.5">
                  <span className="text-muted-foreground text-xs">Account Name</span>
                  <span className="font-medium text-xs">{method.accountName}</span>
                </div>
              )}
              {method.accountNumber && (
                <div className="flex justify-between items-center px-3 py-2.5">
                  <span className="text-muted-foreground text-xs">Account / ID</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm">{method.accountNumber}</span>
                    <button
                      onClick={copyAccountNumber}
                      className="flex size-6 items-center justify-center rounded-md bg-background border border-border hover:bg-muted transition-colors"
                      title="Copy"
                    >
                      {copied ? <Check className="size-3 text-green-500" /> : <Copy className="size-3 text-muted-foreground" />}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {method.instructions && (
            <p className="text-xs text-muted-foreground bg-muted/30 rounded-lg px-3 py-2.5 border border-border">
              {method.instructions}
            </p>
          )}

          {method.qrPath && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Scan QR Code</p>
              <div className="flex justify-center rounded-xl bg-white p-4 border border-border">
                <SecureImage
                  src={method.qrPath}
                  alt="Payment QR Code"
                  width={200}
                  height={200}
                  className="object-contain"
                />
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-sm font-medium">Transaction ID</label>
            <input
              type="text"
              value={txId}
              onChange={(e) => setTxId(e.target.value)}
              placeholder="e.g. TXN123456789"
              className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary/30 transition"
            />
            <p className="text-xs text-muted-foreground">Enter the transaction or reference ID from your transfer</p>
          </div>

          <div className="space-y-1.5">
            <label className="text-sm font-medium">
              Payment Screenshot{" "}
              <span className="text-muted-foreground font-normal">(optional)</span>
            </label>

            {screenshotPreview ? (
              <div className="relative w-full">
                <Image
                  src={screenshotPreview}
                  alt="Screenshot preview"
                  width={480}
                  height={270}
                  className="w-full rounded-xl border border-border object-contain max-h-64"
                />
                <button
                  onClick={clearFile}
                  className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-background/90 border border-border hover:bg-muted transition-colors"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => fileRef.current?.click()}
                className="w-full flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/20 py-8 text-muted-foreground hover:border-primary/40 hover:bg-muted/40 transition-all"
              >
                <Upload className="size-5" />
                <span className="text-sm">Click to upload screenshot</span>
                <span className="text-xs">JPG, PNG or WebP — max 5MB</span>
              </button>
            )}

            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>
        </div>

        {submitError && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            {submitError}
          </div>
        )}

        <button
          onClick={handleSubmit}
          disabled={submitting || (!txId.trim() && !screenshot)}
          className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {submitting ? "Submitting…" : "Submit Payment"}
        </button>

        <p className="text-center text-xs text-muted-foreground">
          Please provide at least a transaction ID or a screenshot.
        </p>
      </div>
    </div>
  )
}
