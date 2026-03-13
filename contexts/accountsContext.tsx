"use client"

import React, { createContext, useContext, useState, useCallback } from "react"
import { SocialAccount, Platform, ConnectionCredentials } from "@/types/social"

interface AccountsContextType {
  accounts: SocialAccount[]
  addAccount: (account: SocialAccount) => void
  removeAccount: (accountId: string) => void
  updateAccount: (accountId: string, patch: Partial<SocialAccount>) => void
  getAccountsByPlatform: (platform: Platform) => SocialAccount[]
  connectAccount: (credentials: ConnectionCredentials) => Promise<SocialAccount>
  isLoading: boolean
  refreshAccounts: () => Promise<void>
  clearAccounts: () => void
}

const AccountsContext = createContext<AccountsContextType | undefined>(undefined)

function parseAccountDates(
  acc: Omit<SocialAccount, "connectedAt" | "lastSyncedAt" | "tokenExpiresAt"> & {
    connectedAt: string
    lastSyncedAt?: string
    tokenExpiresAt?: string
  }
): SocialAccount {
  return {
    ...acc,
    connectedAt: new Date(acc.connectedAt),
    lastSyncedAt: acc.lastSyncedAt ? new Date(acc.lastSyncedAt) : undefined,
    tokenExpiresAt: acc.tokenExpiresAt ? new Date(acc.tokenExpiresAt) : undefined,
  }
}

function clearStorage() {
  try { localStorage.removeItem("connectedAccounts") } catch { }
}

export function AccountsProvider({ children }: { children: React.ReactNode }) {
  const [accounts, setAccounts] = useState<SocialAccount[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const clearAccounts = useCallback(() => {
    clearStorage()
    setAccounts([])
  }, [])

  const refreshAccounts = useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await fetch("/api/v1/social/accounts", { credentials: "include" })
      if (!res.ok) {
        clearStorage()
        setAccounts([])
        return
      }

      const fetched: SocialAccount[] = (await res.json()).map(parseAccountDates)
      setAccounts(fetched)

      // Refresh stale avatar URLs + follower counts; if any were synced re-fetch before marking ready.
      try {
        const syncRes = await fetch("/api/v1/social/accounts/sync", { method: "POST", credentials: "include" })
        const syncData: { synced?: number } = syncRes.ok ? await syncRes.json() : {}
        if (syncData.synced && syncData.synced > 0) {
          const freshRes = await fetch("/api/v1/social/accounts", { credentials: "include" })
          if (freshRes.ok) {
            const fresh: Parameters<typeof parseAccountDates>[0][] = await freshRes.json()
            setAccounts(fresh.map(parseAccountDates))
          }
        }
      } catch { }
    } catch {
      clearStorage()
      setAccounts([])
    } finally {
      setIsLoading(false)
    }
  }, [])

  // NOTE: refreshAccounts is NOT called on mount here.
  // It is called by the auth layer (AuthProviderWithClear in providers.tsx)
  // after the user's auth state is confirmed, to avoid a 401 race condition.

  const addAccount = useCallback((account: SocialAccount) => {
    setAccounts((prev) => {
      if (prev.some((a) => a.accountId === account.accountId)) return prev
      return [...prev, account]
    })
  }, [])

  const removeAccount = useCallback((accountId: string) => {
    setAccounts((prev) => prev.filter((a) => a.accountId !== accountId))
  }, [])

  const updateAccount = useCallback((accountId: string, patch: Partial<SocialAccount>) => {
    setAccounts((prev) => prev.map((a) => (a.accountId === accountId ? { ...a, ...patch } : a)))
  }, [])

  const getAccountsByPlatform = useCallback(
    (platform: Platform) => accounts.filter((a) => a.platform === platform),
    [accounts]
  )

  const connectAccount = async (_credentials: ConnectionCredentials): Promise<SocialAccount> => {
    throw new Error("connectAccount is not implemented — use the OAuth flow instead")
  }

  return (
    <AccountsContext.Provider
      value={{
        accounts,
        addAccount,
        removeAccount,
        updateAccount,
        getAccountsByPlatform,
        connectAccount,
        isLoading,
        refreshAccounts,
        clearAccounts,
      }}
    >
      {children}
    </AccountsContext.Provider>
  )
}

export function useAccounts() {
  const context = useContext(AccountsContext)
  if (context === undefined) throw new Error("useAccounts must be used within an AccountsProvider")
  return context
}
