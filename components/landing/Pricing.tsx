import Link from "next/link"
import { Check } from "lucide-react"

interface Plan {
  id: string
  name: string
  price: number
  postLimit: number
  scheduledLimit: number
  accountLimit: number
  description: string | null
  features: string[]
}

const FEATURE_LABELS: Record<string, string> = {
  "Publish Post":       "Publish posts",
  "Schedule Post":      "Schedule posts",
  "View Analytics":     "Analytics dashboard",
  "View Inbox":         "Inbox",
  "Direct Messages":    "Direct messages",
  "Multiple Accounts":  "Multiple accounts",
  "Upload Media":       "Media uploads",
  "Team Members":       "Team members",
  "Advanced Analytics": "Advanced analytics",
  "Priority Support":   "Priority support",
}

function labelForFeature(name: string): string {
  return FEATURE_LABELS[name] ?? name
}

const PLAN_BULLETS: Record<string, string[]> = {
  Free:  ["2 platforms", "Community support"],
  Pro:   ["All 4 platforms", "AI captions & hashtags", "Content calendar"],
  Team:  ["All platforms", "Custom analytics reports", "API access", "White-label option"],
}

const PLAN_META: Record<string, {
  period: string
  description: string
  cta: string
  ctaStyle: string
  ctaHref?: string
  highlight: boolean
}> = {
  Free: {
    period: "/month",
    description: "Perfect for getting started",
    cta: "Get started free",
    ctaStyle: "bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-200",
    highlight: false,
  },
  Pro: {
    period: "/month",
    description: "For serious creators focused on growth",
    cta: "Start free trial",
    ctaStyle: "bg-gray-900 text-white hover:bg-gray-700",
    highlight: true,
  },
  Team: {
    period: "/month",
    description: "For agencies and growing teams",
    cta: "Contact sales",
    ctaStyle: "bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-200",
    ctaHref: "mailto:hello@smmassistant.io",
    highlight: false,
  },
}

function formatPrice(price: number): string {
  if (price === 0) return "Free"
  return `NPR ${price.toLocaleString("en-IN")}`
}

function buildBullets(plan: Plan): string[] {
  const bullets: string[] = []

  if (plan.accountLimit >= 999999) {
    bullets.push("Unlimited accounts")
  } else {
    bullets.push(`${plan.accountLimit} connected account${plan.accountLimit !== 1 ? "s" : ""}`)
  }

  if (plan.postLimit >= 999999) {
    bullets.push("Unlimited posts")
  } else {
    bullets.push(`${plan.postLimit} posts / month`)
  }

  for (const name of plan.features) {
    const label = labelForFeature(name)
    if (label && !bullets.includes(label)) bullets.push(label)
  }

  const extras = PLAN_BULLETS[plan.name] ?? []
  for (const e of extras) {
    if (!bullets.includes(e)) bullets.push(e)
  }

  return bullets
}

async function fetchPlans(): Promise<Plan[]> {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL!
    const res = await fetch(`${baseUrl}/api/v1/plans`, { next: { revalidate: 300 } })
    if (!res.ok) throw new Error("fetch failed")
    const data = await res.json()
    if (!Array.isArray(data)) throw new Error("unexpected response")
    return data
  } catch {
    return [
      {
        id: "free",
        name: "Free",
        price: 0,
        postLimit: 5,
        scheduledLimit: 0,
        accountLimit: 1,
        description: null,
        features: ["Publish Post"],
      },
      {
        id: "pro",
        name: "Pro",
        price: 2599,
        postLimit: 500,
        scheduledLimit: 200,
        accountLimit: 10,
        description: null,
        features: ["Publish Post", "Schedule Post", "View Analytics", "View Inbox", "Direct Messages", "Multiple Accounts", "Upload Media", "Advanced Analytics", "Priority Support"],
      },
      {
        id: "team",
        name: "Team",
        price: 6699,
        postLimit: 5000,
        scheduledLimit: 1000,
        accountLimit: 50,
        description: null,
        features: ["Publish Post", "Schedule Post", "View Analytics", "View Inbox", "Direct Messages", "Multiple Accounts", "Upload Media", "Advanced Analytics", "Priority Support", "Team Members"],
      },
    ]
  }
}

export default async function Pricing() {
  const plans = await fetchPlans()

  return (
    <section id="pricing" className="bg-[#dce8f5] py-24 px-4">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-16">
          <p className="text-xs uppercase tracking-widest text-blue-500 font-semibold mb-3">
            Pricing
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 leading-tight">
            Simple, transparent pricing
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-sky-500">
              for every creator.
            </span>
          </h2>
          <p className="mt-4 text-gray-500 text-base max-w-sm mx-auto">
            Start free and upgrade as you grow. No hidden fees, cancel anytime.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4">
          {plans.map((plan) => {
            const meta = PLAN_META[plan.name] ?? PLAN_META.Free
            const bullets = buildBullets(plan)

            return (
              <div
                key={plan.id}
                className={`relative flex flex-col rounded-2xl p-6 border transition-shadow ${
                  meta.highlight
                    ? "border-blue-300 bg-white/80 backdrop-blur-sm shadow-xl shadow-blue-200/50 ring-2 ring-blue-400/30"
                    : "border-blue-200/60 bg-white/50 backdrop-blur-sm hover:bg-white/70 hover:shadow-md hover:shadow-blue-100"
                }`}
              >
                {meta.highlight && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap">
                    <span className="bg-gray-900 text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                      Most popular
                    </span>
                  </div>
                )}

                <div className="mb-6">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2">
                    {plan.name}
                  </h3>
                  <div className="flex items-end gap-1 mb-2">
                    <span className="text-4xl font-black text-gray-900">
                      {formatPrice(plan.price)}
                    </span>
                    {plan.price > 0 && (
                      <span className="text-gray-400 text-sm mb-1.5">{meta.period}</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500">{plan.description ?? meta.description}</p>
                </div>

                <ul className="flex flex-col gap-2.5 mb-8 flex-1">
                  {bullets.map((bullet, j) => (
                    <li key={j} className="flex items-center gap-2.5">
                      <Check size={13} className="text-blue-500 flex-shrink-0" />
                      <span className="text-xs text-gray-600">{bullet}</span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={meta.ctaHref ?? "/register"}
                  className={`text-sm font-semibold px-5 py-2.5 rounded-full text-center transition-all ${meta.ctaStyle}`}
                >
                  {meta.cta}
                </Link>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
