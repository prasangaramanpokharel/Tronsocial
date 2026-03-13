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
import ScrollReveal from "./ScrollReveal"

const features = [
  {
    icon: Calendar,
    title: "Smart Scheduling",
    description: "Schedule posts at the optimal time for each platform with AI-powered recommendations.",
    gradient: "from-indigo-500/20 to-blue-500/10",
    border: "border-indigo-500/20",
    iconColor: "text-indigo-400",
    iconBg: "bg-indigo-500/10",
  },
  {
    icon: BarChart3,
    title: "Deep Analytics",
    description: "Track reach, impressions, engagement, and growth across all your accounts in one view.",
    gradient: "from-emerald-500/20 to-teal-500/10",
    border: "border-emerald-500/20",
    iconColor: "text-emerald-400",
    iconBg: "bg-emerald-500/10",
  },
  {
    icon: Layers,
    title: "Multi-Platform",
    description: "Publish to Instagram, TikTok, YouTube, and Facebook simultaneously with one click.",
    gradient: "from-violet-500/20 to-purple-500/10",
    border: "border-violet-500/20",
    iconColor: "text-violet-400",
    iconBg: "bg-violet-500/10",
  },
  {
    icon: Zap,
    title: "AI Content Help",
    description: "Generate captions, hashtags, and content ideas powered by AI in seconds.",
    gradient: "from-amber-500/20 to-orange-500/10",
    border: "border-amber-500/20",
    iconColor: "text-amber-400",
    iconBg: "bg-amber-500/10",
  },
  {
    icon: Globe,
    title: "Timezone Aware",
    description: "Automatically schedule for your audience's timezone, wherever they are in the world.",
    gradient: "from-sky-500/20 to-cyan-500/10",
    border: "border-sky-500/20",
    iconColor: "text-sky-400",
    iconBg: "bg-sky-500/10",
  },
  {
    icon: BellRing,
    title: "Post Reminders",
    description: "Never miss a post with smart notifications and a visual content calendar.",
    gradient: "from-rose-500/20 to-pink-500/10",
    border: "border-rose-500/20",
    iconColor: "text-rose-400",
    iconBg: "bg-rose-500/10",
  },
  {
    icon: Repeat2,
    title: "Auto Republish",
    description: "Automatically reshare your best performing content at the right moment.",
    gradient: "from-indigo-500/20 to-violet-500/10",
    border: "border-indigo-500/20",
    iconColor: "text-indigo-400",
    iconBg: "bg-indigo-500/10",
  },
  {
    icon: Shield,
    title: "Secure OAuth",
    description: "Your accounts are protected with enterprise-grade OAuth 2.0 authentication.",
    gradient: "from-teal-500/20 to-emerald-500/10",
    border: "border-teal-500/20",
    iconColor: "text-teal-400",
    iconBg: "bg-teal-500/10",
  },
]

export default function Features() {
  return (
    <section id="features" className="bg-[#0a0a0f] py-24 px-4">
      <div className="max-w-6xl mx-auto">
        <ScrollReveal className="text-center mb-16">
          <p className="text-xs uppercase tracking-widest text-indigo-400 font-semibold mb-3">
            Built for creators
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-white leading-tight">
            Everything you need to create
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-blue-400 to-sky-400">
              better social content.
            </span>
          </h2>
          <p className="mt-4 text-white/40 text-base max-w-md mx-auto">
            A complete toolkit for creators, marketers, and brands who want to grow faster.
          </p>
        </ScrollReveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {features.map((f, i) => {
            const Icon = f.icon
            return (
              <ScrollReveal key={i} delay={i * 60}>
                <div
                  className={`group p-5 rounded-2xl border ${f.border} bg-gradient-to-br ${f.gradient} hover:border-white/20 hover:bg-white/5 transition-all duration-300 h-full`}
                >
                  <div className={`w-10 h-10 rounded-xl ${f.iconBg} flex items-center justify-center mb-4`}>
                    <Icon size={18} className={f.iconColor} />
                  </div>
                  <h3 className="text-sm font-semibold text-white mb-2">{f.title}</h3>
                  <p className="text-xs text-white/45 leading-relaxed">{f.description}</p>
                </div>
              </ScrollReveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
