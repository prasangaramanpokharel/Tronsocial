import Link from "next/link"
import { ArrowRight } from "lucide-react"
import ScrollReveal from "./ScrollReveal"

export default function CTA({ creatorCount }: { creatorCount?: number }) {
  const label = creatorCount
    ? `${(Math.floor(creatorCount / 1000) * 1000).toLocaleString()}+`
    : "12,000+"
  return (
    <section className="bg-[#0a0a0f] py-16 px-4">
      <div className="max-w-4xl mx-auto">
        <ScrollReveal>
          <div className="relative rounded-3xl overflow-hidden p-10 sm:p-16 text-center border border-indigo-500/20">
            {/* Background gradient */}
            <div
              className="absolute inset-0"
              style={{
                background: "radial-gradient(ellipse at 50% 0%, rgba(99,102,241,0.2) 0%, rgba(59,130,246,0.1) 40%, transparent 70%)",
              }}
            />
            {/* Subtle grid */}
            <div
              className="absolute inset-0 opacity-5"
              style={{
                backgroundImage: "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
                backgroundSize: "40px 40px",
              }}
            />

            <div className="relative z-10">
              <p className="text-indigo-400 text-xs font-semibold uppercase tracking-widest mb-4">
                Get started today
              </p>
              <h2 className="text-3xl sm:text-4xl font-black text-white leading-tight mb-4">
                Start creating your first
                <br />
                post today.
              </h2>
              <p className="text-white/40 text-base max-w-md mx-auto mb-8">
                Join {label} creators who are saving hours every week with SMMAssistant. Free forever, no credit card required.
              </p>
              <Link
                href="/register"
                className="inline-flex items-center gap-2 bg-white text-gray-900 font-semibold px-7 py-3.5 rounded-full hover:bg-gray-100 transition-colors text-sm shadow-xl shadow-white/10"
              >
                Create your free account
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  )
}
