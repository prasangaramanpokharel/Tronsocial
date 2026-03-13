"use client"

import Link from "next/link"
import { Megaphone, Zap, ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export default function AdsPage() {
  return (
    <div className="p-6 flex flex-col items-center justify-center min-h-[calc(100vh-56px)]">
      <div className="max-w-lg w-full text-center space-y-6">
        <div className="flex justify-center">
          <div className="relative flex items-center justify-center size-24 rounded-3xl bg-primary/10 border border-primary/20">
            <Megaphone className="size-12 text-primary" />
            <span className="absolute -top-2 -right-2">
              <Badge className="text-[10px] px-1.5 py-0.5 bg-orange-500 text-white border-0">Soon</Badge>
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Ads Manager</h1>
          <p className="text-muted-foreground text-base leading-relaxed">
            Create, manage, and optimize paid advertising campaigns across all your social platforms from one place.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          {[
            { icon: "🎯", title: "Targeted Campaigns", desc: "Reach the right audience with precision targeting" },
            { icon: "📊", title: "Performance Insights", desc: "Track ROI and optimize spend in real-time" },
            { icon: "🔄", title: "Cross-platform Ads", desc: "Run ads on Facebook, Instagram, TikTok & more" },
            { icon: "💰", title: "Budget Control", desc: "Set daily and lifetime budgets with full control" },
          ].map((f) => (
            <div
              key={f.title}
              className="flex items-start gap-3 rounded-xl border border-border bg-card p-4"
            >
              <span className="text-xl leading-none mt-0.5">{f.icon}</span>
              <div>
                <p className="text-sm font-medium">{f.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Button asChild>
            <Link href="/dashboard">
              <ArrowLeft className="size-4" />
              Back to Dashboard
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/dashboard/billing">
              <Zap className="size-4" />
              Upgrade Plan
            </Link>
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          Ads Manager is coming soon. We&apos;ll notify you when it&apos;s ready.
        </p>
      </div>
    </div>
  )
}
