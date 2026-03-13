import { Sparkles, MousePointerClick, Rocket } from "lucide-react"
import ScrollReveal from "./ScrollReveal"

const steps = [
  {
    number: "01",
    icon: Sparkles,
    title: "Connect your accounts",
    description:
      "Link your Instagram, TikTok, YouTube, and Facebook accounts in seconds with secure OAuth authentication.",
  },
  {
    number: "02",
    icon: MousePointerClick,
    title: "Create your content",
    description:
      "Use our editor and templates to design beautiful posts, carousels, reels, and videos with AI assistance.",
  },
  {
    number: "03",
    icon: Rocket,
    title: "Schedule & publish",
    description:
      "Set the perfect time to post or let our AI suggest optimal slots. Publish to all platforms simultaneously.",
  },
]

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="bg-[#0d0d14] py-24 px-4">
      <div className="max-w-5xl mx-auto">
        <ScrollReveal className="text-center mb-16">
          <p className="text-xs uppercase tracking-widest text-indigo-400 font-semibold mb-3">
            How it works
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold text-white">
            Three steps to a better
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-blue-400 to-sky-400">
              social media presence.
            </span>
          </h2>
        </ScrollReveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {steps.map((step, i) => {
            const Icon = step.icon
            return (
              <ScrollReveal key={i} delay={i * 120}>
                <div className="relative">
                  {i < steps.length - 1 && (
                    <div className="hidden md:block absolute top-7 left-full w-full h-px bg-gradient-to-r from-white/10 to-transparent z-0" />
                  )}
                  <div className="relative z-10 flex flex-col gap-4 p-6 rounded-2xl border border-white/8 bg-white/3 hover:bg-white/5 hover:border-white/15 transition-all duration-300">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center">
                        <Icon size={20} className="text-indigo-400" />
                      </div>
                      <span className="text-3xl font-black text-white/10">{step.number}</span>
                    </div>
                    <h3 className="text-base font-semibold text-white">{step.title}</h3>
                    <p className="text-sm text-white/50 leading-relaxed">{step.description}</p>
                  </div>
                </div>
              </ScrollReveal>
            )
          })}
        </div>
      </div>
    </section>
  )
}
