"use client"

import Image from "next/image"
import Link from "next/link"
import { useState } from "react"
import { ArrowRight, Play } from "lucide-react"
import type { CreatorAvatar } from "@/app/page"

function formatCreatorCount(n: number): string {
  if (n >= 1000) return `${(Math.floor(n / 1000) * 1000).toLocaleString()}+`
  return "1,000+"
}

const FALLBACK_COLORS = ["#818cf8", "#60a5fa", "#34d399", "#f472b6"]

function AvatarBubble({ avatar, index, bg }: { avatar: CreatorAvatar; index: number; bg: string }) {
  const [errored, setErrored] = useState(false)
  const initial = (avatar.name ?? "U").charAt(0).toUpperCase()

  if (!avatar.avatarUrl || errored) {
    return (
      <span
        className="w-7 h-7 rounded-full border-2 border-[#dce8f5] flex items-center justify-center text-[10px] font-bold text-white shrink-0"
        style={{ background: bg, zIndex: 10 - index }}
      >
        {initial}
      </span>
    )
  }

  return (
    <span
      className="w-7 h-7 rounded-full border-2 border-[#dce8f5] overflow-hidden shrink-0 block"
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
    <section className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden bg-[#dce8f5] text-gray-900 pt-32 pb-16">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] rounded-full opacity-40"
          style={{
            background:
              "radial-gradient(ellipse at center, #93c5fd 0%, #bfdbfe 40%, transparent 75%)",
          }}
        />
      </div>

      <div className="relative z-10 mb-6">
        <span className="inline-flex items-center gap-2 bg-white/80 backdrop-blur-sm border border-blue-200 text-blue-700 text-xs font-semibold px-4 py-1.5 rounded-full shadow-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
          New — AI-powered scheduling is here
        </span>
      </div>

      <h1 className="relative z-10 text-center text-5xl sm:text-6xl md:text-7xl font-bold tracking-tight leading-[1.1] max-w-4xl px-4 text-gray-900">
        Manage your Social Media like a Pro
        <br />
        <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-blue-500 to-sky-500">
          posts in seconds.
        </span>
      </h1>

      <p className="relative z-10 mt-6 text-center text-lg text-gray-500 max-w-xl px-4 leading-relaxed">
        Schedule, design, and publish across every platform — all from one powerful dashboard. Save hours every week.
      </p>

      <div className="relative z-10 mt-10 flex flex-col sm:flex-row items-center gap-4">
        <Link
          href="/register"
          className="inline-flex items-center gap-2 bg-gray-900 text-white font-semibold px-6 py-3 rounded-full hover:bg-gray-700 transition-all text-sm shadow-md"
        >
          Start for free
          <ArrowRight size={16} />
        </Link>
        <Link
          href="/#features"
          className="inline-flex items-center gap-2 text-gray-500 hover:text-gray-800 transition-colors text-sm font-medium"
        >
          <span className="w-8 h-8 rounded-full border border-gray-300 bg-white/70 flex items-center justify-center shadow-sm">
            <Play size={12} className="ml-0.5 text-gray-600" />
          </span>
          See features
        </Link>
      </div>

      <div className="relative z-10 mt-10 flex flex-wrap justify-center items-center gap-4 text-gray-500 text-xs font-medium">
        <span className="flex items-center gap-2">
          <span className="flex -space-x-2">
            {avatars.map((a, i) => (
              <AvatarBubble key={i} avatar={a} index={i} bg={FALLBACK_COLORS[i % FALLBACK_COLORS.length]} />
            ))}
          </span>
          <span className="text-gray-600 font-semibold">{label} creators</span>
        </span>
        <span className="text-gray-300">·</span>
        <span>4.9 / 5 rating</span>
        <span className="text-gray-300">·</span>
        <span>No credit card needed</span>
      </div>

      <div className="relative z-10 mt-14 w-full max-w-5xl px-4">
        <div className="rounded-2xl border border-blue-200/60 bg-white/60 backdrop-blur-sm overflow-hidden shadow-2xl shadow-blue-200/50">
          <div className="flex items-center gap-2 px-4 py-3 bg-white/80 border-b border-blue-100">
            <span className="w-3 h-3 rounded-full bg-red-400/70" />
            <span className="w-3 h-3 rounded-full bg-yellow-400/70" />
            <span className="w-3 h-3 rounded-full bg-green-400/70" />
            <div className="ml-4 flex-1 bg-gray-100 rounded-full h-5 text-gray-400 text-[10px] flex items-center px-3">
              app.smmassistant.io/dashboard
            </div>
          </div>
          <div className="relative w-full aspect-video overflow-hidden">
            <Image
              src="/images/hero/1.png"
              alt="SMMAssistant dashboard preview"
              fill
              className="object-cover object-top"
              priority
            />
          </div>
        </div>
      </div>

      <div className="relative z-10 mt-10 pb-8 flex items-center gap-8 text-gray-400 text-xs font-semibold tracking-widest uppercase">
        {["Instagram", "TikTok", "YouTube", "Facebook"].map((p) => (
          <span key={p}>{p}</span>
        ))}
      </div>
    </section>
  )
}
