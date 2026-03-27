"use client"

import { useState, useEffect, useCallback } from "react"
import type { UserPlanResponse } from "@/types/subscription"

interface UsePlanResult {
  plan: UserPlanResponse["plan"] | null
  features: string[]
  usage: UserPlanResponse["usage"]
  expiresAt?: string | null
  isLoading: boolean
  error: string | null
  hasFeature: (endpoint: string) => boolean
  refresh: () => void
}

const DEFAULT_USAGE: UserPlanResponse["usage"] = {
  postsThisMonth: 0,
  scheduledPosts: 0,
}

export function usePlan(): UsePlanResult {
  const [data, setData] = useState<UserPlanResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setError(null)

    fetch("/api/v1/me/plan", { credentials: "include" })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          throw new Error(body.message ?? `HTTP ${res.status}`)
        }
        return res.json() as Promise<UserPlanResponse>
      })
      .then((json) => {
        if (!cancelled) setData(json)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load plan")
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => { cancelled = true }
  }, [tick])

  const refresh = useCallback(() => setTick((t) => t + 1), [])

  const hasFeature = useCallback(
    (endpoint: string) => {
      if (!data) return false
      return data.features.includes(endpoint)
    },
    [data]
  )

  return {
    plan: data?.plan ?? null,
    features: data?.features ?? [],
    usage: data?.usage ?? DEFAULT_USAGE,
    expiresAt: data?.expiresAt ?? null,
    isLoading,
    error,
    hasFeature,
    refresh,
  }
}
