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

// Feature labels shown in Nepali on the landing page
// Mapped from the feature `name` stored in the DB
const FEATURE_LABELS: Record<string, string> = {
  "Publish Post":          "पोस्ट पब्लिस गर्नुहोस्",
  "Schedule Post":         "पोस्ट शेड्युल गर्नुहोस्",
  "View Analytics":        "एनालिटिक्स हेर्नुहोस्",
  "View Inbox":            "इनबक्स हेर्नुहोस्",
  "Direct Messages":       "डाइरेक्ट मेसेज",
  "Multiple Accounts":     "धेरै अकाउन्ट",
  "Upload Media":          "मिडिया अपलोड",
  "Team Members":          "टिम सदस्य",
  "Advanced Analytics":    "उन्नत एनालिटिक्स",
  "Priority Support":      "प्रायोरिटी सपोर्ट",
}

function labelForFeature(name: string): string {
  return FEATURE_LABELS[name] ?? name
}

// Per-plan extra marketing bullets (shown after DB features)
const PLAN_BULLETS: Record<string, string[]> = {
  Free:  ["२ प्लेटफर्म", "कम्युनिटी सपोर्ट"],
  Pro:   ["सबै ४ प्लेटफर्म", "AI क्याप्सन र ह्यासट्याग", "कन्टेन्ट क्यालेन्डर"],
  Team:  ["सबै प्लेटफर्म", "कस्टम एनालिटिक्स रिपोर्ट", "API एक्सेस", "ह्वाइट-लेबल विकल्प"],
}

const PLAN_META: Record<string, {
  period: string
  description: string
  cta: string
  ctaStyle: string
  highlight: boolean
}> = {
  Free: {
    period: "/महिना",
    description: "सुरुवात गर्नका लागि उत्तम",
    cta: "सुरु गर्नुहोस्",
    ctaStyle: "bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-200",
    highlight: false,
  },
  Pro: {
    period: "/महिना",
    description: "ग्रोथका लागि गम्भीर क्रिएटरहरूका लागि",
    cta: "निःशुल्क ट्रायल सुरु गर्नुहोस्",
    ctaStyle: "bg-gray-900 text-white hover:bg-gray-700",
    highlight: true,
  },
  Team: {
    period: "/महिना",
    description: "एजेन्सी र बढ्दो टिमहरूका लागि",
    cta: "सेल्समा सम्पर्क गर्नुहोस्",
    ctaStyle: "bg-gray-100 text-gray-700 hover:bg-gray-200 border border-gray-200",
    highlight: false,
  },
}

function formatPrice(price: number, name: string): string {
  if (price === 0) return "रू 0"
  return `रू ${price.toLocaleString("en-IN")}`
}

function buildBullets(plan: Plan): string[] {
  const bullets: string[] = []

  // Account limit
  if (plan.accountLimit >= 999999) {
    bullets.push("असीमित अकाउन्ट")
  } else {
    bullets.push(`${plan.accountLimit} कनेक्टेड अकाउन्ट`)
  }

  // Post limit
  if (plan.postLimit >= 999999) {
    bullets.push("असीमित पोस्ट")
  } else {
    bullets.push(`${plan.postLimit} पोस्ट/महिना`)
  }

  // DB feature names → Nepali labels
  for (const name of plan.features) {
    const label = labelForFeature(name)
    if (label && !bullets.includes(label)) bullets.push(label)
  }

  // Append marketing extras
  const extras = PLAN_BULLETS[plan.name] ?? []
  for (const e of extras) {
    if (!bullets.includes(e)) bullets.push(e)
  }

  return bullets
}

async function fetchPlans(): Promise<Plan[]> {
  try {
    // Always use localhost for internal SSR fetches — tunnel/external URLs may be unreachable
    const baseUrl = `http://localhost:${process.env.PORT ?? 3000}`

    const res = await fetch(`${baseUrl}/api/v1/plans`, {
      next: { revalidate: 300 },
    })
    if (!res.ok) throw new Error("fetch failed")
    const data = await res.json()
    if (!Array.isArray(data)) throw new Error("unexpected response")
    return data
  } catch {
    // Fallback: static data so the landing page always renders
    return [
      {
        id: "free",
        name: "Free",
        price: 0,
        postLimit: 5,
        scheduledLimit: 0,
        accountLimit: 1,
        description: "सुरुवात गर्नका लागि उत्तम",
        features: ["Publish Post"],
      },
      {
        id: "pro",
        name: "Pro",
        price: 2599,
        postLimit: 500,
        scheduledLimit: 200,
        accountLimit: 10,
        description: "ग्रोथका लागि गम्भीर क्रिएटरहरूका लागि",
        features: ["Publish Post", "Schedule Post", "View Analytics", "View Inbox", "Direct Messages", "Multiple Accounts", "Upload Media", "Advanced Analytics", "Priority Support"],
      },
      {
        id: "team",
        name: "Team",
        price: 6699,
        postLimit: 5000,
        scheduledLimit: 1000,
        accountLimit: 50,
        description: "एजेन्सी र बढ्दो टिमहरूका लागि",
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
        {/* Header */}
        <div className="text-center mb-16">
          <p className="text-xs uppercase tracking-widest text-blue-500 font-semibold mb-3">
            Pricing
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 leading-tight">
            आफ्नो लागि उपयुक्त प्लान
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-sky-500">
              छान्नुहोस्।
            </span>
          </h2>
          <p className="mt-4 text-gray-500 text-base max-w-sm mx-auto">
            निःशुल्क सुरु गर्नुहोस्, जरुरत अनुसार अपग्रेड गर्नुहोस्। कुनै लुकेको शुल्क छैन।
          </p>
        </div>

        {/* Plans grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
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
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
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
                      {formatPrice(plan.price, plan.name)}
                    </span>
                    <span className="text-gray-400 text-sm mb-1.5">{meta.period}</span>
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
                  href="/register"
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
