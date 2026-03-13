import Link from "next/link"
import { Check, X } from "lucide-react"
import ScrollReveal from "./ScrollReveal"

const PLANS = [
  {
    id: "free",
    name: "Free",
    price: 0,
    period: "/month",
    description: "Perfect for getting started",
    cta: "Get started free",
    ctaHref: "/register",
    ctaStyle: "bg-white/8 text-white/80 hover:bg-white/15 border border-white/10",
    highlight: false,
    bullets: [
      { label: "1 connected account",     supported: true },
      { label: "5 posts / month",          supported: true },
      { label: "Publish posts",            supported: true },
      { label: "Schedule posts",           supported: false },
      { label: "Analytics dashboard",      supported: false },
      { label: "Inbox & direct messages",  supported: false },
      { label: "Media uploads",            supported: false },
      { label: "Priority support",         supported: false },
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: 5000,
    period: "/month",
    description: "For creators serious about growth",
    cta: "Start free trial",
    ctaHref: "/register",
    ctaStyle: "bg-white text-gray-900 hover:bg-gray-100",
    highlight: true,
    bullets: [
      { label: "5 connected accounts",    supported: true },
      { label: "50 posts / month",         supported: true },
      { label: "Publish & schedule posts", supported: true },
      { label: "Analytics dashboard",      supported: true },
      { label: "Inbox & direct messages",  supported: true },
      { label: "Media uploads",            supported: true },
      { label: "Priority support",         supported: false },
    ],
  },
  {
    id: "team",
    name: "Team",
    price: 15000,
    period: "/month",
    description: "For agencies and growing teams",
    cta: "Contact sales",
    ctaHref: "mailto:hello@smmassistant.io",
    ctaStyle: "bg-white/8 text-white/80 hover:bg-white/15 border border-white/10",
    highlight: false,
    bullets: [
      { label: "20 connected accounts",   supported: true },
      { label: "500 posts / month",        supported: true },
      { label: "Publish & schedule posts", supported: true },
      { label: "Analytics dashboard",      supported: true },
      { label: "Inbox & direct messages",  supported: true },
      { label: "Media uploads",            supported: true },
      { label: "Priority support",         supported: true },
    ],
  },
]

function formatPrice(price: number): string {
  if (price === 0) return "Free"
  return `NPR ${price.toLocaleString("en-IN")}`
}

export default function Pricing() {
  return (
    <section id="pricing" className="bg-[#0a0a0f] py-24 px-4">
      <div className="max-w-5xl mx-auto">
        <ScrollReveal className="text-center mb-16">
          <p className="text-xs uppercase tracking-widest text-indigo-400 font-semibold mb-3">
            Pricing
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-white leading-tight">
            Simple, transparent pricing
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-blue-400 to-sky-400">
              for every creator.
            </span>
          </h2>
          <p className="mt-4 text-white/40 text-base max-w-sm mx-auto">
            Start free and upgrade as you grow. No hidden fees, cancel anytime.
          </p>
        </ScrollReveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4">
          {PLANS.map((plan, i) => (
            <ScrollReveal key={plan.id} delay={i * 100}>
              <div
                className={`relative flex flex-col rounded-2xl p-6 border transition-all h-full ${
                  plan.highlight
                    ? "border-indigo-500/40 bg-indigo-500/8 shadow-xl shadow-indigo-500/10 ring-1 ring-indigo-500/30"
                    : "border-white/8 bg-white/3 hover:bg-white/5 hover:border-white/15"
                }`}
              >
                {plan.highlight && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 whitespace-nowrap">
                    <span className="bg-indigo-500 text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">
                      Most popular
                    </span>
                  </div>
                )}

                <div className="mb-6">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-white/30 mb-2">
                    {plan.name}
                  </h3>
                  <div className="flex items-end gap-1 mb-2">
                    <span className="text-4xl font-black text-white">
                      {formatPrice(plan.price)}
                    </span>
                    {plan.price > 0 && (
                      <span className="text-white/30 text-sm mb-1.5">{plan.period}</span>
                    )}
                  </div>
                  <p className="text-xs text-white/40">{plan.description}</p>
                </div>

                <ul className="flex flex-col gap-2.5 mb-8 flex-1">
                  {plan.bullets.map((bullet, j) => (
                    <li key={j} className="flex items-center gap-2.5">
                      {bullet.supported
                        ? <Check size={13} className="text-indigo-400 flex-shrink-0" />
                        : <X size={13} className="text-white/15 flex-shrink-0" />
                      }
                      <span className={`text-xs ${bullet.supported ? "text-white/60" : "text-white/20"}`}>
                        {bullet.label}
                      </span>
                    </li>
                  ))}
                </ul>

                <Link
                  href={plan.ctaHref}
                  className={`text-sm font-semibold px-5 py-2.5 rounded-full text-center transition-all ${plan.ctaStyle}`}
                >
                  {plan.cta}
                </Link>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  )
}

