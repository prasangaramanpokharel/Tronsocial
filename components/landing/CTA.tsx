import Link from "next/link"
import { ArrowRight } from "lucide-react"

export default function CTA({ creatorCount }: { creatorCount?: number }) {
  const label = creatorCount
    ? `${(Math.floor(creatorCount / 1000) * 1000).toLocaleString()}+`
    : "12,000+"
  return (
    <section className="bg-[#dce8f5] py-16 px-4">
      <div className="max-w-4xl mx-auto">
        <div
          className="relative rounded-3xl overflow-hidden p-10 sm:p-16 text-center"
          style={{
            background: "linear-gradient(135deg, #1d4ed8 0%, #2563eb 40%, #0284c7 75%, #0ea5e9 100%)",
          }}
        >
          <div className="absolute inset-0 bg-white/5" />

          <div className="relative z-10">
            <p className="text-blue-100 text-xs font-semibold uppercase tracking-widest mb-4">
              Get started today
            </p>
            <h2 className="text-3xl sm:text-4xl font-black text-white leading-tight mb-4">
              Start creating your first
              <br />
              post today.
            </h2>
            <p className="text-blue-100 text-base max-w-md mx-auto mb-8">
              Join {label} creators who are saving hours every week with SMMAssistant. Free forever, no credit card required.
            </p>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 bg-white text-blue-700 font-semibold px-7 py-3.5 rounded-full hover:bg-blue-50 transition-colors text-sm shadow-xl"
            >
              Create your free account
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
