"use client"

import React, { createContext, useContext, useState, useEffect } from "react"
import { SocialAccount, Platform, ConnectionCredentials } from "@/types/social"
import { useAuth } from "@/contexts/AuthContext"

interface AccountsContextType {
  accounts: SocialAccount[]
  addAccount: (account: SocialAccount) => void
  removeAccount: (accountId: string) => Promise<void>
  getAccountsByPlatform: (platform: Platform) => SocialAccount[]
  connectAccount: (credentials: ConnectionCredentials) => Promise<SocialAccount>
  isLoading: boolean
  refresh: () => Promise<void>
}

const AccountsContext = createContext<AccountsContextType | undefined>(undefined)

export function AccountsProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth()
  const [accounts, setAccounts] = useState<SocialAccount[]>([])
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    if (isAuthenticated) refresh()
    else setAccounts([])
  }, [isAuthenticated])

  const refresh = async () => {
    setIsLoading(true)
    try {
      const res = await fetch("/api/v1/social/accounts")
      if (res.ok) setAccounts(await res.json())
    } catch {} finally {
      setIsLoading(false)
    }
  }

  const connectAccount = async (credentials: ConnectionCredentials): Promise<SocialAccount> => {
    const res = await fetch("/api/v1/social/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(credentials),
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.message || "Failed to connect account")
    setAccounts((prev) => {
      const exists = prev.findIndex((a) => a.accountId === data.accountId)
      if (exists >= 0) {
        const updated = [...prev]
        updated[exists] = data
        return updated
      }
      return [...prev, data]
    })
    return data
  }

  const addAccount = (account: SocialAccount) => {
    setAccounts((prev) => {
      const exists = prev.findIndex((a) => a.accountId === account.accountId)
      if (exists >= 0) {
        const updated = [...prev]
        updated[exists] = account
        return updated
      }
      return [...prev, account]
    })
  }

  const removeAccount = async (accountId: string) => {
    await fetch(`/api/v1/social/accounts/${accountId}`, { method: "DELETE" })
    setAccounts((prev) => prev.filter((a) => a.accountId !== accountId))
  }

  const getAccountsByPlatform = (platform: Platform) =>
    accounts.filter((acc) => acc.platform === platform)

  return (
    <AccountsContext.Provider
      value={{ accounts, addAccount, removeAccount, getAccountsByPlatform, connectAccount, isLoading, refresh }}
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
