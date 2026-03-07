import Link from "next/link"
import { ArrowRight } from "lucide-react"

const templates = [
  {
    id: 1,
    label: "Premium",
    bg: "from-gray-800 to-gray-900",
    accent: "text-amber-400",
    size: "row-span-2",
  },
  {
    id: 2,
    label: "Food",
    bg: "from-orange-900 to-yellow-900",
    accent: "text-orange-400",
    size: "",
  },
  {
    id: 3,
    label: "Fashion",
    bg: "from-slate-800 to-zinc-900",
    accent: "text-white",
    size: "",
  },
  {
    id: 4,
    label: "Modern",
    bg: "from-stone-800 to-stone-900",
    accent: "text-stone-300",
    size: "col-span-2",
  },
  {
    id: 5,
    label: "Finance",
    bg: "from-green-900 to-emerald-950",
    accent: "text-green-400",
    size: "",
  },
  {
    id: 6,
    label: "Tech",
    bg: "from-blue-950 to-indigo-950",
    accent: "text-blue-400",
    size: "",
  },
  {
    id: 7,
    label: "Lifestyle",
    bg: "from-purple-900 to-pink-950",
    accent: "text-pink-400",
    size: "",
  },
  {
    id: 8,
    label: "Minimal",
    bg: "from-zinc-700 to-zinc-900",
    accent: "text-zinc-300",
    size: "",
  },
]

export default function Templates() {
  return (
    <section id="templates" className="bg-[#0a0a0f] py-24 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-14">
          <h2 className="text-3xl sm:text-4xl font-bold text-white leading-tight">
            Post templates{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-400">
              for every platform.
            </span>
          </h2>
          <p className="mt-4 text-white/50 text-base max-w-md mx-auto">
            Pick a template, customize your content, and publish in minutes — no design skills needed.
          </p>
        </div>

        {/* Templates grid */}
        <div className="grid grid-cols-3 gap-3 auto-rows-[160px]">
          {templates.map((t) => (
            <div
              key={t.id}
              className={`relative rounded-xl bg-gradient-to-br ${t.bg} border border-white/5 overflow-hidden group cursor-pointer ${t.size}`}
            >
              {/* Inner glow */}
              <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              {/* Label */}
              <div className="absolute bottom-3 left-3">
                <span className={`text-xs font-bold tracking-wider uppercase ${t.accent}`}>
                  {t.label}
                </span>
              </div>
              {/* Decorative blobs */}
              <div className="absolute top-4 right-4 w-12 h-12 rounded-full bg-white/5 blur-xl" />
              <div className="absolute -bottom-4 -left-4 w-20 h-20 rounded-full bg-white/5 blur-2xl" />
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="mt-10 text-center">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 bg-white text-gray-900 font-semibold px-6 py-3 rounded-full hover:bg-gray-100 transition-colors text-sm shadow-md"
          >
            Browse all templates
            <ArrowRight size={15} />
          </Link>
        </div>
      </div>
    </section>
  )
}
