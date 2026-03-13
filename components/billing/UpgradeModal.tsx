"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { X, Check, Zap, Users, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { usePlan } from "@/hooks/plan/plan"

interface UpgradeModalProps {
  open: boolean
  onClose: () => void
  trigger?: "post:schedule" | "storage:upload" | "accounts:multiple" | "post_limit" | string
}

const PLANS = [
  {
    name: "Free",
    price: 0,
    icon: Sparkles,
    color: "text-muted-foreground",
    bgColor: "bg-muted/40",
    borderColor: "border-border",
    features: [
      "5 posts per month",
      "1 connected account",
      "Basic publish",
      "Draft saving",
    ],
    cta: null,
  },
  {
    name: "Pro",
    price: 2599,
    icon: Zap,
    color: "text-blue-600",
    bgColor: "bg-blue-500/5",
    borderColor: "border-blue-500/40",
    highlight: true,
    features: [
      "500 posts per month",
      "10 connected accounts",
      "Post scheduling",
      "Media uploads",
      "Analytics",
      "Inbox & DMs",
      "Priority support",
    ],
    cta: "Upgrade to Pro",
  },
  {
    name: "Team",
    price: 6699,
    icon: Users,
    color: "text-purple-600",
    bgColor: "bg-purple-500/5",
    borderColor: "border-purple-500/40",
    features: [
      "5,000 posts per month",
      "50 connected accounts",
      "Everything in Pro",
      "Team members",
      "Advanced analytics",
    ],
    cta: "Upgrade to Team",
  },
]

const TRIGGER_MESSAGES: Record<string, string> = {
  "post:schedule": "Post scheduling is a Pro feature.",
  "storage:upload": "Media uploads are a Pro feature.",
  "accounts:multiple": "Posting to multiple accounts is a Pro feature.",
  post_limit: "You've reached your monthly post limit.",
}

export function UpgradeModal({ open, onClose, trigger }: UpgradeModalProps) {
  const router = useRouter()
  const [planIds, setPlanIds] = useState<Record<string, string>>({})
  const { plan: currentPlan } = usePlan()
  const currentPlanName = currentPlan?.name ?? "Free"

  useEffect(() => {
    if (!open) return
    fetch("/api/v1/plans")
      .then((r) => r.json())
      .then((plans: Array<{ id: string; name: string }>) => {
        const map: Record<string, string> = {}
        for (const p of plans) map[p.name] = p.id
        setPlanIds(map)
      })
      .catch(() => {})
  }, [open])

  if (!open) return null

  const triggerMsg = trigger ? TRIGGER_MESSAGES[trigger] : null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />

      <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-border bg-background shadow-2xl overflow-hidden">
        <div className="px-6 pt-6 pb-4 border-b border-border flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">Upgrade your plan</h2>
            {triggerMsg ? (
              <p className="text-sm text-muted-foreground mt-1">{triggerMsg} Choose a plan to unlock it.</p>
            ) : (
              <p className="text-sm text-muted-foreground mt-1">Unlock more features with a Pro or Team plan.</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="shrink-0 rounded-lg p-1.5 hover:bg-muted/60 transition-colors text-muted-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-4 p-6">
          {PLANS.map((plan) => {
            const Icon = plan.icon
            return (
              <div
                key={plan.name}
                className={`rounded-xl border p-4 flex flex-col gap-3 ${plan.bgColor} ${plan.borderColor} ${
                  plan.highlight ? "ring-2 ring-blue-500/30" : ""
                }`}
              >
                <div className="flex items-center gap-2">
                  <div className={`p-1.5 rounded-lg bg-background/80 ${plan.color}`}>
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div>
                    <p className={`text-sm font-bold ${plan.color}`}>{plan.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {plan.price === 0 ? "Free" : `रू ${plan.price.toLocaleString()}/mo`}
                    </p>
                  </div>
                  {plan.highlight && (
                    <span className="ml-auto text-[10px] font-semibold bg-blue-500 text-white px-1.5 py-0.5 rounded-full">
                      Popular
                    </span>
                  )}
                </div>

                <ul className="space-y-1.5 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-1.5 text-xs text-foreground/80">
                      <Check className="h-3 w-3 shrink-0 mt-0.5 text-green-500" />
                      {f}
                    </li>
                  ))}
                </ul>

                {plan.cta ? (
                  <Button
                    size="sm"
                    className={`w-full mt-1 text-xs h-8 ${
                      plan.highlight
                        ? "bg-blue-600 hover:bg-blue-700 text-white"
                        : "bg-purple-600 hover:bg-purple-700 text-white"
                    }`}
                     onClick={() => {
                       onClose()
                       const id = planIds[plan.name]
                       if (id) router.push(`/dashboard/checkout/${id}`)
                     }}
                  >
                    {plan.cta}
                  </Button>
                ) : (
                  <div className="mt-1 h-8 flex items-center justify-center text-xs text-muted-foreground">
                    {plan.name === currentPlanName ? "Current plan" : plan.name}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
