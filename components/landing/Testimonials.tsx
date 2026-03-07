import { Star } from "lucide-react"

const testimonials = [
  {
    name: "Sarah K.",
    handle: "@sarahkcreates",
    platform: "Instagram · 48K followers",
    rating: 5,
    text: "Vibe Social completely changed how I manage my content. I used to spend 3 hours every Sunday scheduling posts — now it takes 20 minutes. The templates are incredible.",
    avatar: "SK",
    color: "bg-pink-500",
  },
  {
    name: "Marcus T.",
    handle: "@marcustech",
    platform: "YouTube · 120K subscribers",
    rating: 5,
    text: "The YouTube scheduling with native publish-at support is a game changer. I can plan a full month of content in one session and the analytics dashboard keeps me informed.",
    avatar: "MT",
    color: "bg-red-500",
  },
  {
    name: "Priya N.",
    handle: "@priyabrandco",
    platform: "Agency owner · 12 clients",
    rating: 5,
    text: "Managing 12 client accounts used to be chaos. Now everything is in one place. The multi-platform publishing saves us easily 15+ hours per week across the team.",
    avatar: "PN",
    color: "bg-violet-500",
  },
  {
    name: "James L.",
    handle: "@jameslifts",
    platform: "TikTok · 230K followers",
    rating: 5,
    text: "I was skeptical at first but the TikTok integration works flawlessly. The AI caption suggestions actually sound like me, not a robot. Highly recommend.",
    avatar: "JL",
    color: "bg-blue-500",
  },
  {
    name: "Aisha R.",
    handle: "@aishafoods",
    platform: "Facebook + Instagram",
    rating: 5,
    text: "The cross-platform scheduling is seamless. I create once and publish everywhere. The analytics show me which platform is performing best so I can double down.",
    avatar: "AR",
    color: "bg-amber-500",
  },
  {
    name: "Leo B.",
    handle: "@leobmedia",
    platform: "Marketing Director",
    rating: 5,
    text: "Our team's productivity shot up 40% after switching. The content calendar view is beautiful and the approval workflow saves so many back-and-forth emails.",
    avatar: "LB",
    color: "bg-teal-500",
  },
]

export default function Testimonials() {
  return (
    <section id="testimonials" className="bg-[#0a0a0f] py-24 px-4">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-16">
          <p className="text-xs uppercase tracking-widest text-white/30 font-semibold mb-3">
            Testimonials
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-white leading-tight">
            Loved by creators and marketers
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-pink-400 to-violet-400">
              worldwide.
            </span>
          </h2>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {testimonials.map((t, i) => (
            <div
              key={i}
              className="p-6 rounded-2xl border border-white/5 bg-white/[0.03] flex flex-col gap-4 hover:bg-white/[0.05] transition-colors"
            >
              {/* Stars */}
              <div className="flex gap-1">
                {Array.from({ length: t.rating }).map((_, j) => (
                  <Star key={j} size={12} className="fill-amber-400 text-amber-400" />
                ))}
              </div>

              {/* Quote */}
              <p className="text-sm text-white/70 leading-relaxed flex-1">{t.text}</p>

              {/* Author */}
              <div className="flex items-center gap-3 pt-2 border-t border-white/5">
                <div
                  className={`w-9 h-9 rounded-full ${t.color} flex items-center justify-center text-white text-xs font-bold flex-shrink-0`}
                >
                  {t.avatar}
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{t.name}</p>
                  <p className="text-xs text-white/40">{t.platform}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
