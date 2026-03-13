import {
  Calendar,
  BarChart3,
  Layers,
  Zap,
  Globe,
  BellRing,
  Repeat2,
  Shield,
} from "lucide-react"

const features = [
  {
    icon: Calendar,
    title: "Smart Scheduling",
    description: "Schedule posts at the optimal time for each platform with AI-powered recommendations.",
    color: "text-blue-600",
    bg: "bg-blue-50",
    border: "border-blue-100",
  },
  {
    icon: BarChart3,
    title: "Deep Analytics",
    description: "Track reach, impressions, engagement, and growth across all your accounts in one view.",
    color: "text-emerald-600",
    bg: "bg-emerald-50",
    border: "border-emerald-100",
  },
  {
    icon: Layers,
    title: "Multi-Platform",
    description: "Publish to Instagram, TikTok, YouTube, and Facebook simultaneously with one click.",
    color: "text-violet-600",
    bg: "bg-violet-50",
    border: "border-violet-100",
  },
  {
    icon: Zap,
    title: "AI Content Help",
    description: "Generate captions, hashtags, and content ideas powered by AI in seconds.",
    color: "text-amber-600",
    bg: "bg-amber-50",
    border: "border-amber-100",
  },
  {
    icon: Globe,
    title: "Timezone Aware",
    description: "Automatically schedule for your audience's timezone, wherever they are in the world.",
    color: "text-sky-600",
    bg: "bg-sky-50",
    border: "border-sky-100",
  },
  {
    icon: BellRing,
    title: "Post Reminders",
    description: "Never miss a post with smart notifications and a visual content calendar.",
    color: "text-rose-600",
    bg: "bg-rose-50",
    border: "border-rose-100",
  },
  {
    icon: Repeat2,
    title: "Auto Republish",
    description: "Automatically reshare your best performing content at the right moment.",
    color: "text-indigo-600",
    bg: "bg-indigo-50",
    border: "border-indigo-100",
  },
  {
    icon: Shield,
    title: "Secure OAuth",
    description: "Your accounts are protected with enterprise-grade OAuth 2.0 authentication.",
    color: "text-teal-600",
    bg: "bg-teal-50",
    border: "border-teal-100",
  },
]

export default function Features() {
  return (
    <section id="features" className="bg-[#dce8f5] py-24 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <p className="text-xs uppercase tracking-widest text-blue-500 font-semibold mb-3">
            Built for creators
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 leading-tight">
            Everything you need to create
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-sky-500">
              better social content.
            </span>
          </h2>
          <p className="mt-4 text-gray-500 text-base max-w-md mx-auto">
            A complete toolkit for creators, marketers, and brands who want to grow faster.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {features.map((f, i) => {
            const Icon = f.icon
            return (
              <div
                key={i}
                className={`group p-5 rounded-2xl border ${f.border} bg-white/60 backdrop-blur-sm hover:bg-white/80 hover:shadow-md hover:shadow-blue-100 transition-all duration-300`}
              >
                <div className={`w-10 h-10 rounded-xl ${f.bg} flex items-center justify-center mb-4`}>
                  <Icon size={18} className={f.color} />
                </div>
                <h3 className="text-sm font-semibold text-gray-900 mb-2">{f.title}</h3>
                <p className="text-xs text-gray-500 leading-relaxed">{f.description}</p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
