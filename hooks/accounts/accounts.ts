import useSWR from "swr"
import type { SWRConfiguration } from "swr"

const fetcher = (url: string) =>
  fetch(url, { credentials: "include" }).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`)
    return r.json()
  })

export interface ConnectedAccount {
  id: string
  accountId: string
  platform: string
  username: string
  displayName: string
  email?: string
  avatarUrl?: string
  followersCount: number
  connectionStatus: string
  connectedAt: string
  lastSyncedAt?: string
}

const SWR_OPTIONS: SWRConfiguration = {
  revalidateOnFocus: false,
  revalidateIfStale: true,
  refreshInterval: 120_000,
  dedupingInterval: 2_000,
  keepPreviousData: true,
}

export function useConnectData() {
  const { data, error, isLoading, mutate } = useSWR<ConnectedAccount[]>(
    "/api/v1/social/accounts",
    fetcher,
    { ...SWR_OPTIONS, refreshInterval: 60_000 }
  )

  return {
    accounts: data ?? [],
    error,
    isLoading,
    mutate,
  }
}
