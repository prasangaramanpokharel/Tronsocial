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
      acc[existingIndex] = account
    } else {
      acc.push(account)
    }
    return acc
  }, [])
}

function parseAccountDates(acc: Omit<SocialAccount, "connectedAt" | "lastSyncedAt" | "tokenExpiresAt"> & { connectedAt: string; lastSyncedAt?: string; tokenExpiresAt?: string }): SocialAccount {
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
      const res = await fetch("/api/v1/social/accounts", { credentials: "include" })
      if (res.ok) {
        const dbAccounts: SocialAccount[] = (await res.json()).map(parseAccountDates)
        setAccounts(dbAccounts)
        try {
          localStorage.setItem("connectedAccounts", JSON.stringify(dbAccounts))
        } catch { }
        setIsLoading(false)
        return
      }
    } catch { }

    try {
      const stored = localStorage.getItem("connectedAccounts")
      if (stored) {
        const parsed = JSON.parse(stored).map(parseAccountDates)
        setAccounts(dedupeByAccountId(parsed))
      }
    } catch { } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    refreshAccounts()
  }, [refreshAccounts])

  const addAccount = useCallback((account: SocialAccount) => {
    setAccounts(prevAccounts => {
      const accountExists = prevAccounts.some(acc => acc.accountId === account.accountId)
      if (accountExists) return prevAccounts
      const updatedAccounts = [...prevAccounts, account]
      try {
        localStorage.setItem("connectedAccounts", JSON.stringify(updatedAccounts))
      } catch { }
      return updatedAccounts
    })
  }, [])

  const removeAccount = useCallback((accountId: string) => {
    setAccounts(prevAccounts => {
      const updatedAccounts = prevAccounts.filter(acc => acc.accountId !== accountId)
      try {
        localStorage.setItem("connectedAccounts", JSON.stringify(updatedAccounts))
      } catch { }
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
      } catch { }
      return updatedAccounts
    })
  }, [])

  const getAccountsByPlatform = useCallback((platform: Platform): SocialAccount[] => {
    return accounts.filter(acc => acc.platform === platform)
  }, [accounts])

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
