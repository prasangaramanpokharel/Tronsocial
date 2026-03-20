"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { ArrowRight, Play } from "lucide-react"
import type { CreatorAvatar } from "@/app/page"
import { getAvatarUrl } from "@/utils/avatar"

function formatCreatorCount(n: number): string {
  if (n >= 1000) return `${(Math.floor(n / 1000) * 1000).toLocaleString()}+`
  return "1282+"
}

const FALLBACK_COLORS = ["#818cf8", "#60a5fa", "#34d399", "#f472b6"]

function AvatarBubble({ avatar, index, bg }: { avatar: CreatorAvatar; index: number; bg: string }) {
  const [errored, setErrored] = useState(false)
  const initial = (avatar.name ?? "U").charAt(0).toUpperCase()
  const avatarSrc = getAvatarUrl(avatar.avatarUrl)

  if ((!avatar.avatarUrl || errored) && avatarSrc === "/images/default-avatar.svg") {
    return (
      <span
        className="w-7 h-7 rounded-full border-2 border-white/20 overflow-hidden shrink-0 block"
        style={{ zIndex: 10 - index }}
      >
        <Image
          src={avatarSrc}
          alt={avatar.name ?? "creator"}
          width={28}
          height={28}
          className="w-full h-full object-cover"
        />
      </span>
    )
  }

  if (!avatar.avatarUrl || errored) {
    return (
      <span
        className="w-7 h-7 rounded-full border-2 border-white/20 flex items-center justify-center text-[10px] font-bold text-white shrink-0"
        style={{ background: bg, zIndex: 10 - index }}
      >
        {initial}
      </span>
    )
  }

  return (
    <span
      className="w-7 h-7 rounded-full border-2 border-white/20 overflow-hidden shrink-0 block"
      style={{ zIndex: 10 - index }}
    >
      <Image
        src={avatar.avatarUrl}
        alt={avatar.name ?? "creator"}
        width={28}
        height={28}
        unoptimized
        className="w-full h-full object-cover"
        onError={() => setErrored(true)}
      />
    </span>
  )
}

export default function Hero({
  creatorCount,
  creatorAvatars = [],
}: {
  creatorCount?: number
  creatorAvatars?: CreatorAvatar[]
}) {
  const label = creatorCount ? formatCreatorCount(creatorCount) : "1,000+"

  const avatars: CreatorAvatar[] =
    creatorAvatars.length > 0
      ? creatorAvatars.slice(0, 4)
      : [
          { name: "Alex", avatarUrl: null },
          { name: "Sara", avatarUrl: null },
          { name: "Mike", avatarUrl: null },
          { name: "Priya", avatarUrl: null },
        ]

  return (
    <section className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden bg-[#0a0a0f] text-white pt-32 pb-16">
      {/* Full-bleed hero background image */}
      <div className="absolute inset-0 z-0">
        <Image
          src="/images/hero/1.png"
          alt=""
          fill
          className="object-cover object-center opacity-20"
          priority
        />
        {/* layered gradient overlays for depth */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0a0a0f]/60 via-[#0a0a0f]/30 to-[#0a0a0f]" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0a0a0f]/60 via-transparent to-[#0a0a0f]/60" />
      </div>

      {/* Animated ambient blobs */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div
          className="absolute top-1/4 left-1/4 w-[600px] h-[600px] rounded-full opacity-10 animate-float"
          style={{
            background: "radial-gradient(ellipse at center, #6366f1 0%, #3b82f6 50%, transparent 75%)",
            filter: "blur(80px)",
          }}
        />
        <div
          className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] rounded-full opacity-8 animate-float"
          style={{
            background: "radial-gradient(ellipse at center, #0ea5e9 0%, #6366f1 50%, transparent 75%)",
            filter: "blur(60px)",
            animationDelay: "2s",
          }}
        />
      </div>

      {/* Badge */}
      <div className="relative z-10 mb-6 animate-fade-in" style={{ animationDelay: "100ms" }}>
        <span className="inline-flex items-center gap-2 bg-white/5 backdrop-blur-sm border border-white/10 text-indigo-300 text-xs font-semibold px-4 py-1.5 rounded-full shadow-sm animate-badge-glow">
          <span className="relative flex items-center justify-center w-2 h-2">
            <span className="absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75 animate-ping" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-indigo-400" />
          </span>
          AI-powered scheduling — coming soon
        </span>
      </div>

      {/* Heading */}
      <h1
        className="relative z-10 text-center text-5xl sm:text-6xl md:text-7xl font-bold tracking-tight leading-[1.1] max-w-4xl px-4 text-white animate-fade-up"
        style={{ animationDelay: "200ms" }}
      >
       Manage your social media
        <br />
        <span
          className="text-transparent bg-clip-text"
          style={{
            backgroundImage: "linear-gradient(90deg, #6366f1, #3b82f6, #0ea5e9, #6366f1)",
            backgroundSize: "200% auto",
            animation: "shimmer 4s linear infinite",
          }}
        >
          posts like a pro!
        </span>
      </h1>

      {/* Subtext */}
      <p
        className="relative z-10 mt-6 text-center text-lg text-white/50 max-w-xl px-4 leading-relaxed animate-fade-up"
        style={{ animationDelay: "300ms" }}
      >
        Schedule and publish across every platform — all from one powerful dashboard. Save hours every week.
      </p>

      {/* CTAs */}
      <div
        className="relative z-10 mt-10 flex flex-col sm:flex-row items-center gap-4 animate-fade-up"
        style={{ animationDelay: "400ms" }}
      >
        <Link
          href="/register"
          className="inline-flex items-center gap-2 bg-white text-gray-900 font-semibold px-6 py-3 rounded-full hover:bg-gray-100 transition-all text-sm shadow-md shadow-white/10"
        >
          Start for free
          <ArrowRight size={16} />
        </Link>
        <Link
          href="/#features"
          className="inline-flex items-center gap-2 text-white/50 hover:text-white transition-colors text-sm font-medium"
        >
          <span className="w-8 h-8 rounded-full border border-white/15 bg-white/5 flex items-center justify-center">
            <Play size={12} className="ml-0.5 text-white/60" />
          </span>
          See features
        </Link>
      </div>

      {/* Social proof */}
      <div
        className="relative z-10 mt-10 flex flex-wrap justify-center items-center gap-4 text-white/40 text-xs font-medium animate-fade-up"
        style={{ animationDelay: "500ms" }}
      >
        <span className="flex items-center gap-2">
          <span className="flex -space-x-2">
            {avatars.map((a, i) => (
              <AvatarBubble key={i} avatar={a} index={i} bg={FALLBACK_COLORS[i % FALLBACK_COLORS.length]} />
            ))}
          </span>
          <span className="text-white/70 font-semibold">{label} creators</span>
        </span>
        <span className="text-white/20">·</span>
        <span>4.9 / 5 rating</span>
        <span className="text-white/20">·</span>
        <span>No credit card needed</span>
      </div>

      {/* Platform logos */}
      <div
        className="relative z-10 mt-10 pb-8 flex items-center gap-8 text-white/20 text-xs font-semibold tracking-widest uppercase animate-fade-up"
        style={{ animationDelay: "600ms" }}
      >
        {["Instagram", "TikTok", "YouTube", "Facebook"].map((p) => (
          <span key={p} className="hover:text-white/50 transition-colors cursor-default">
            {p}
          </span>
        ))}
      </div>

      {/* Scroll indicator */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 animate-fade-in" style={{ animationDelay: "900ms" }}>
        <div className="w-5 h-8 rounded-full border border-white/20 flex items-start justify-center pt-1.5">
          <div className="w-1 h-2 rounded-full bg-white/40 animate-bounce" />
        </div>
      </div>
    </section>
  )
}
