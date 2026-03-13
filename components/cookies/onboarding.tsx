"use client"

import { useEffect, useState } from "react"
import { Cookie, X, ShieldCheck, BarChart2, Settings2 } from "lucide-react"
import { Button } from "@/components/ui/button"

type ConsentStatus = "granted" | "rejected" | null

interface ConsentRecord {
  status: ConsentStatus
  timestamp: number
  expires: number
  version: string
}

const CONSENT_KEY = "cookie_consent"
const CONSENT_VERSION = "1.0"
const CONSENT_TTL_MS = 365 * 24 * 60 * 60 * 1000

function readConsent(): ConsentRecord | null {
  try {
    const raw = localStorage.getItem(CONSENT_KEY)
    if (!raw) return null
    const record: ConsentRecord = JSON.parse(raw)
    if (record.version !== CONSENT_VERSION) return null
    if (Date.now() > record.expires) {
      localStorage.removeItem(CONSENT_KEY)
      return null
    }
    return record
  } catch {
    return null
  }
}

function writeConsent(status: ConsentStatus) {
  const now = Date.now()
  const record: ConsentRecord = {
    status,
    timestamp: now,
    expires: now + CONSENT_TTL_MS,
    version: CONSENT_VERSION,
  }
  localStorage.setItem(CONSENT_KEY, JSON.stringify(record))
  const maxAge = CONSENT_TTL_MS / 1000
  document.cookie = `cookie_consent=${status}; max-age=${maxAge}; path=/; SameSite=Lax`
}

const pills = [
  { icon: ShieldCheck, label: "Essential", desc: "Authentication & security", always: true },
  { icon: BarChart2, label: "Analytics", desc: "Usage insights", always: false },
  { icon: Settings2, label: "Preferences", desc: "Theme & settings", always: false },
]

export function CookieConsent() {
  const [mounted, setMounted] = useState(false)
  const [visible, setVisible] = useState(false)
  const [exiting, setExiting] = useState(false)

  useEffect(() => {
    setMounted(true)
    const record = readConsent()
    if (!record) {
      setTimeout(() => setVisible(true), 600)
    }
  }, [])

  function dismiss(status: ConsentStatus) {
    writeConsent(status)
    setExiting(true)
    setTimeout(() => {
      setExiting(false)
      setVisible(false)
    }, 320)
  }

  if (!mounted || !visible) return null

  return (
    <div
      className="fixed bottom-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2"
      style={{
        animation: exiting
          ? "cookie-slide-out 0.32s cubic-bezier(0.4,0,1,1) forwards"
          : "cookie-slide-in 0.4s cubic-bezier(0.16,1,0.3,1) forwards",
      }}
    >
      <style>{`
        @keyframes cookie-slide-in {
          from { opacity: 0; transform: translateX(-50%) translateY(24px); }
          to   { opacity: 1; transform: translateX(-50%) translateY(0); }
        }
        @keyframes cookie-slide-out {
          from { opacity: 1; transform: translateX(-50%) translateY(0); }
          to   { opacity: 0; transform: translateX(-50%) translateY(24px); }
        }
      `}</style>

      <div className="relative rounded-2xl border border-blue-100 bg-white px-6 py-5 shadow-lg shadow-blue-100/50">
        <button
          onClick={() => dismiss("rejected")}
          aria-label="Dismiss"
          className="absolute right-4 top-4 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-3 pr-6">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/10">
            <Cookie className="h-5 w-5 text-blue-600" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">We use cookies</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              We use cookies to keep you signed in, remember your preferences, and improve the experience.
              Essential cookies are always active.
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {pills.map(({ icon: Icon, label, always }) => (
            <div
              key={label}
              className="flex items-center gap-1.5 rounded-full border border-blue-100 bg-blue-50 px-3 py-1"
            >
              <Icon className="h-3 w-3 text-blue-400" />
              <span className="text-xs text-blue-700">{label}</span>
              {always && (
                <span className="ml-0.5 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600">
                  Always on
                </span>
              )}
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => dismiss("rejected")}
            className="h-8 rounded-lg text-xs text-muted-foreground hover:bg-blue-50 hover:text-foreground"
          >
            Reject optional
          </Button>
          <Button
            size="sm"
            onClick={() => dismiss("granted")}
            className="h-8 rounded-lg bg-blue-600 text-xs font-medium text-white hover:bg-blue-500"
          >
            Accept all
          </Button>
        </div>
      </div>
    </div>
  )
}
