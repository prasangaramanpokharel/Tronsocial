"use client"

import React, { createContext, useContext, useState, useEffect, useCallback } from "react"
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
}

const AccountsContext = createContext<AccountsContextType | undefined>(undefined)

function dedupeByAccountId(list: SocialAccount[]): SocialAccount[] {
  return list.reduce((acc: SocialAccount[], account) => {
    const existingIndex = acc.findIndex((a) => a.accountId === account.accountId)
    if (existingIndex >= 0) {
      acc[existingIndex] = account // keep latest
    } else {
      acc.push(account)
    }
    return acc
  }, [])
}

function parseAccountDates(acc: any): SocialAccount {
  return {
    ...acc,
    connectedAt: new Date(acc.connectedAt),
    lastSyncedAt: acc.lastSyncedAt ? new Date(acc.lastSyncedAt) : undefined,
    tokenExpiresAt: acc.tokenExpiresAt ? new Date(acc.tokenExpiresAt) : undefined,
  }
}

export function AccountsProvider({ children }: { children: React.ReactNode }) {
  const [accounts, setAccounts] = useState<SocialAccount[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const refreshAccounts = useCallback(async () => {
    setIsLoading(true)
    try {
      // Fetch from DB (requires auth cookie)
      const res = await fetch("/api/v1/social/accounts", { credentials: "include" })
      if (res.ok) {
        const dbAccounts: SocialAccount[] = (await res.json()).map(parseAccountDates)
        // Merge: DB is authoritative; also pull any localStorage entries not yet in DB
        let localAccounts: SocialAccount[] = []
        try {
          const stored = localStorage.getItem("connectedAccounts")
          if (stored) localAccounts = JSON.parse(stored).map(parseAccountDates)
        } catch {
          // ignore
        }
        // DB accounts take precedence; add any local-only entries not yet synced
        const dbIds = new Set(dbAccounts.map((a) => a.accountId))
        const localOnly = localAccounts.filter((a) => !dbIds.has(a.accountId))
        const merged = dedupeByAccountId([...dbAccounts, ...localOnly])
        setAccounts(merged)
        // Keep localStorage in sync
        try {
          localStorage.setItem("connectedAccounts", JSON.stringify(merged))
        } catch {
          // ignore
        }
        setIsLoading(false)
        return
      }
    } catch {
      // Network error or not authenticated — fall through to localStorage
    }

    // Fallback: load from localStorage only
    try {
      const stored = localStorage.getItem("connectedAccounts")
      if (stored) {
        const parsed = JSON.parse(stored).map(parseAccountDates)
        setAccounts(dedupeByAccountId(parsed))
      }
    } catch (error) {
      console.error("Failed to load accounts:", error)
    } finally {
      setIsLoading(false)
    }
    setIsLoading(false)
  }, [])

  useEffect(() => {
    refreshAccounts()
  }, [refreshAccounts])

  /**
   * addAccount - memoized with useCallback to prevent dependency loop
   * Uses functional state update to avoid needing 'accounts' in dependency array
   * Prevents duplicate accounts by checking accountId
   */
  const addAccount = useCallback((account: SocialAccount) => {
    setAccounts(prevAccounts => {
      const accountExists = prevAccounts.some(acc => acc.accountId === account.accountId)
      if (accountExists) {
        console.warn(`Account with ID ${account.accountId} already exists. Skipping duplicate.`)
        return prevAccounts
      }
      const updatedAccounts = [...prevAccounts, account]
      try {
        localStorage.setItem("connectedAccounts", JSON.stringify(updatedAccounts))
      } catch (error) {
        console.error("Failed to save accounts:", error)
      }
      return updatedAccounts
    })
  }, [])

  const removeAccount = useCallback((accountId: string) => {
    setAccounts(prevAccounts => {
      const updatedAccounts = prevAccounts.filter(acc => acc.accountId !== accountId)
      try {
        localStorage.setItem("connectedAccounts", JSON.stringify(updatedAccounts))
      } catch (error) {
        console.error("Failed to save accounts:", error)
      }
      return updatedAccounts
    })
  }, [])

  const updateAccount = useCallback((accountId: string, patch: Partial<SocialAccount>) => {
    setAccounts(prevAccounts => {
      const updatedAccounts = prevAccounts.map(acc =>
        acc.accountId === accountId ? { ...acc, ...patch } : acc
      )
      try {
        localStorage.setItem("connectedAccounts", JSON.stringify(updatedAccounts))
      } catch (error) {
        console.error("Failed to save accounts:", error)
      }
      return updatedAccounts
    })
  }, [])

  const getAccountsByPlatform = useCallback((platform: Platform): SocialAccount[] => {
    return accounts.filter(acc => acc.platform === platform)
  }, [accounts])

  const connectAccount = async (credentials: ConnectionCredentials): Promise<SocialAccount> => {
    // TODO: Implement actual OAuth/API connection
    // This is a mock implementation
    await new Promise(resolve => setTimeout(resolve, 1000))

    const newAccount: SocialAccount = {
      id: `acc_${Date.now()}`,
      accountId: `${credentials.platform}_${Date.now()}`,
      platform: credentials.platform,
      username: `user_${credentials.platform}`,
      displayName: `Demo ${credentials.platform} Account`,
      email: `demo@${credentials.platform}.com`,
      followersCount: Math.floor(Math.random() * 10000),
      connectionStatus: "connected",
      accessToken: credentials.accessToken || "mock_token_" + Date.now(),
      refreshToken: "mock_refresh_token",
      tokenExpiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000), // 60 days
      connectedAt: new Date(),
      lastSyncedAt: new Date(),
    }

    addAccount(newAccount)
    return newAccount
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
      }}
    >
      {children}
    </AccountsContext.Provider>
  )
}

export function useAccounts() {
  const context = useContext(AccountsContext)
  if (context === undefined) {
    throw new Error("useAccounts must be used within an AccountsProvider")
  }
  return context
}
