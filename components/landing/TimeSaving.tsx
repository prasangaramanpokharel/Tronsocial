import { CheckCircle2 } from "lucide-react"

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
    <section className="bg-[#dce8f5] py-24 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          {/* Left */}
          <div>
            <p className="text-xs uppercase tracking-widest text-blue-500 font-semibold mb-3">
              Time saving
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 leading-tight mb-6">
              Save hours every week —{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-sky-500">
                without losing quality.
              </span>
            </h2>
            <p className="text-gray-500 text-base leading-relaxed mb-8">
              Stop jumping between apps and manually reposting. SMMAssistant centralizes everything so you can focus on creating — not managing.
            </p>

            <ul className="flex flex-col gap-3">
              {benefits.map((b, i) => (
                <li key={i} className="flex items-start gap-3">
                  <CheckCircle2 size={16} className="text-blue-500 mt-0.5 flex-shrink-0" />
                  <span className="text-sm text-gray-600">{b}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Right — stats cards */}
          <div className="grid grid-cols-1 gap-4">
            {stats.map((s, i) => (
              <div
                key={i}
                className="flex items-center gap-5 p-5 rounded-2xl border border-blue-200/60 bg-white/50 backdrop-blur-sm"
              >
                <span className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-sky-500">
                  {s.value}
                </span>
                <span className="text-sm text-gray-500">{s.label}</span>
              </div>
            ))}

            {/* Visual card */}
            <div className="p-5 rounded-2xl border border-blue-200/60 bg-white/50 backdrop-blur-sm">
              <div className="flex items-center justify-between mb-4">
                <span className="text-xs font-semibold text-gray-500">Weekly content output</span>
                <span className="text-xs text-blue-600 font-semibold">+243%</span>
              </div>
              <div className="flex items-end gap-2 h-16">
                {[30, 45, 35, 60, 55, 80, 100].map((h, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-sm bg-gradient-to-t from-blue-600 to-sky-400 opacity-80"
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
