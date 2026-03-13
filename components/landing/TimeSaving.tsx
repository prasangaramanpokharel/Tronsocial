import { CheckCircle2 } from "lucide-react"
import ScrollReveal from "./ScrollReveal"

const benefits = [
  "Bulk schedule a full week of content in minutes",
  "Cross-platform publishing with zero repetition",
  "Unlimited post drafts and content calendar",
  "Analytics reports in one consolidated view",
  "AI caption and hashtag generation",
  "Advanced audience timezone scheduling",
]

const stats = [
  { value: "12h+", label: "saved per week on average" },
  { value: "4×", label: "faster content creation" },
  { value: "68%", label: "increase in engagement" },
]

export default function TimeSaving() {
  return (
    <section className="bg-[#0d0d14] py-24 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          <ScrollReveal>
            <p className="text-xs uppercase tracking-widest text-indigo-400 font-semibold mb-3">
              Time saving
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold text-white leading-tight mb-6">
              Save hours every week —{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-blue-400 to-sky-400">
                without losing quality.
              </span>
            </h2>
            <p className="text-white/40 text-base leading-relaxed mb-8">
              Stop jumping between apps and manually reposting. SMMAssistant centralizes everything so you can focus on creating — not managing.
            </p>

            <ul className="flex flex-col gap-3">
              {benefits.map((b, i) => (
                <li key={i} className="flex items-start gap-3">
                  <CheckCircle2 size={16} className="text-indigo-400 mt-0.5 flex-shrink-0" />
                  <span className="text-sm text-white/60">{b}</span>
                </li>
              ))}
            </ul>
          </ScrollReveal>

          <div className="grid grid-cols-1 gap-4">
            {stats.map((s, i) => (
              <ScrollReveal key={i} delay={i * 100}>
                <div className="flex items-center gap-5 p-5 rounded-2xl border border-white/8 bg-white/3 hover:bg-white/5 hover:border-white/15 transition-all">
                  <span className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-sky-400">
                    {s.value}
                  </span>
                  <span className="text-sm text-white/50">{s.label}</span>
                </div>
              </ScrollReveal>
            ))}

            <ScrollReveal delay={300}>
              <div className="p-5 rounded-2xl border border-white/8 bg-white/3">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-semibold text-white/40">Weekly content output</span>
                  <span className="text-xs text-indigo-400 font-semibold">+243%</span>
                </div>
                <div className="flex items-end gap-2 h-16">
                  {[30, 45, 35, 60, 55, 80, 100].map((h, i) => (
                    <div
                      key={i}
                      className="flex-1 rounded-sm bg-gradient-to-t from-indigo-500 to-sky-400 opacity-70"
                      style={{ height: `${h}%` }}
                    />
                  ))}
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </div>
    </section>
  )
}
