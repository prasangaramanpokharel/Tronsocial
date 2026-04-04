"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import Image from "next/image"
import { ArrowLeft, Check, Users, Sparkles, AlertCircle } from "lucide-react"
import Link from "next/link"

function methodIcon(name: string): string {
  const n = name.toLowerCase()
  if (n.includes("esewa")) return "/images/payment/esewa.png"
  if (n.includes("fonepay")) return "/images/payment/fonepay.png"
  return "/images/payment/bank.png"
}

interface Plan {
  id: string
  name: string
  price: number
  postLimit: number
  scheduledLimit: number
  accountLimit: number
  description: string | null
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

const PLAN_ICONS: Record<string, React.ElementType> = {
  Free: Sparkles,
  Team: Users,
}

export default function CheckoutPage() {
  const { planId } = useParams<{ planId: string }>()
  const router = useRouter()

  const [plan, setPlan] = useState<Plan | null>(null)
  const [methods, setMethods] = useState<PaymentMethod[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    (async () => {
      try {
        const [plansRes, methodsRes] = await Promise.all([
          fetch("/api/v1/plans", { credentials: "include" }),
          fetch("/api/v1/payments/methods", { credentials: "include" }),
        ])
        
        if (!plansRes.ok) throw new Error(`Failed to load plans (${plansRes.status})`)
        if (!methodsRes.ok) throw new Error(`Failed to load payment methods (${methodsRes.status})`)
        
        const plans = await plansRes.json() as Plan[]
        const mets = await methodsRes.json() as PaymentMethod[]
        
        const found = plans.find((p) => p.id === planId) ?? null
        if (!found) {
          setError("Plan not found.")
        } else {
          setPlan(found)
        }
        setMethods(mets)
      } catch {
        setError("Failed to load checkout data.")
      } finally {
        setLoading(false)
      }
    })()
  }, [planId])

  const handleProceed = () => {
    if (!selected) return
    router.push(`/dashboard/checkout/${planId}/manual?methodId=${selected}`)
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (error || !plan) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-6">
        <div className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {error ?? "Plan not found."}
        </div>
        <Link href="/dashboard/settings" className="text-sm text-primary underline underline-offset-2">
          Back to settings
        </Link>
      </div>
    )
  }

  const PlanIcon = PLAN_ICONS[plan.name] ?? null
  const selectedMethod = methods.find((m) => m.id === selected) ?? null

  return (
    <div className="min-h-screen bg-background p-4 sm:p-8">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/settings"
            className="flex size-8 items-center justify-center rounded-lg border border-border hover:bg-muted/50 transition-colors"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold">Checkout</h1>
            <p className="text-xs text-muted-foreground">Select a payment method to continue</p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 flex items-center gap-4">
          <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary overflow-hidden shrink-0">
            {plan.name === "Pro" ? (
              <Image src="/images/pro/1.png" alt="Pro" width={48} height={48} className="size-12 object-cover rounded-xl" />
            ) : PlanIcon ? (
              <PlanIcon className="size-6" />
            ) : (
              <Sparkles className="size-6" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold">{plan.name} Plan</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {plan.description ?? `${plan.postLimit.toLocaleString()} posts/mo · ${plan.accountLimit} accounts`}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-lg font-bold">रू {plan.price.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">per month</p>
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-semibold">Payment Method</p>

          {methods.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-10 text-center text-sm text-muted-foreground">
              No payment methods available. Please contact support.
            </div>
          ) : (
            <div className="space-y-2">
              {methods.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setSelected(m.id)}
                  className={`w-full flex items-start gap-3 rounded-xl border p-4 text-left transition-all ${
                    selected === m.id
                      ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                      : "border-border bg-card hover:border-primary/40"
                  }`}
                >
                  <div className="flex size-9 items-center justify-center rounded-lg bg-white border border-border shrink-0 mt-0.5">
                    <Image src={methodIcon(m.name)} alt={m.name} width={28} height={28} className="object-contain" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold">{m.name}</p>
                    {m.bankName && (
                      <p className="text-xs text-muted-foreground mt-0.5">{m.bankName}</p>
                    )}
                    {m.accountNumber && (
                      <p className="text-xs font-mono font-medium text-foreground mt-0.5">{m.accountNumber}</p>
                    )}
                    {m.accountName && (
                      <p className="text-xs text-muted-foreground">{m.accountName}</p>
                    )}
                  </div>
                  <div className={`flex size-5 items-center justify-center rounded-full border-2 shrink-0 mt-0.5 ${
                    selected === m.id ? "border-primary bg-primary" : "border-border"
                  }`}>
                    {selected === m.id && <Check className="size-3 text-primary-foreground" />}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {selectedMethod && (selectedMethod.bankName || selectedMethod.accountNumber || selectedMethod.instructions) && (
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-2">
            <p className="text-xs font-semibold text-primary">Payment Instructions</p>
            {selectedMethod.bankName && (
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Bank</span>
                <span className="font-medium">{selectedMethod.bankName}</span>
              </div>
            )}
            {selectedMethod.accountName && (
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Account Name</span>
                <span className="font-medium">{selectedMethod.accountName}</span>
              </div>
            )}
            {selectedMethod.accountNumber && (
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Account / ID</span>
                <span className="font-mono font-semibold text-foreground">{selectedMethod.accountNumber}</span>
              </div>
            )}
            {selectedMethod.instructions && (
              <p className="text-xs text-muted-foreground pt-1 border-t border-primary/10">{selectedMethod.instructions}</p>
            )}
            {selectedMethod.qrPath && (
              <div className="flex justify-center pt-2">
                <div className="rounded-xl bg-white p-3 border border-border">
                  <Image src={selectedMethod.qrPath} alt="QR Code" width={160} height={160} className="object-contain" />
                </div>
              </div>
            )}
          </div>
        )}

        <div className="rounded-xl border border-border bg-muted/30 p-4 space-y-1.5 text-xs text-muted-foreground">
          <div className="flex justify-between">
            <span>{plan.name} Plan (1 month)</span>
            <span>रू {plan.price.toLocaleString()}</span>
          </div>
          <div className="flex justify-between border-t border-border pt-1.5 font-semibold text-foreground">
            <span>Total due</span>
            <span>रू {plan.price.toLocaleString()}</span>
          </div>
        </div>

        <button
          onClick={handleProceed}
          disabled={!selected}
          className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Continue to Payment
        </button>
      </div>
    </div>
  )
}
