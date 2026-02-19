"use client"

import React, { createContext, useContext, useState, useEffect } from "react"
import { SocialAccount, Platform, ConnectionCredentials } from "@/types/social"

interface AccountsContextType {
  accounts: SocialAccount[]
  addAccount: (account: SocialAccount) => void
  removeAccount: (accountId: string) => void
  getAccountsByPlatform: (platform: Platform) => SocialAccount[]
  connectAccount: (credentials: ConnectionCredentials) => Promise<SocialAccount>
  isLoading: boolean
}

const AccountsContext = createContext<AccountsContextType | undefined>(undefined)

export function AccountsProvider({ children }: { children: React.ReactNode }) {
  const [accounts, setAccounts] = useState<SocialAccount[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Load accounts from localStorage
    loadAccounts()
  }, [])

  const loadAccounts = () => {
    try {
      const stored = localStorage.getItem("connectedAccounts")
      if (stored) {
        const parsed = JSON.parse(stored)
        // Convert date strings back to Date objects
        const accountsWithDates = parsed.map((acc: any) => ({
          ...acc,
          connectedAt: new Date(acc.connectedAt),
          lastSyncedAt: acc.lastSyncedAt ? new Date(acc.lastSyncedAt) : undefined,
          tokenExpiresAt: acc.tokenExpiresAt ? new Date(acc.tokenExpiresAt) : undefined,
        }))
        setAccounts(accountsWithDates)
      }
    } catch (error) {
      console.error("Failed to load accounts:", error)
    } finally {
      setIsLoading(false)
    }
  }

  const saveAccounts = (updatedAccounts: SocialAccount[]) => {
    try {
      localStorage.setItem("connectedAccounts", JSON.stringify(updatedAccounts))
      setAccounts(updatedAccounts)
    } catch (error) {
      console.error("Failed to save accounts:", error)
    }
  }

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

    const updatedAccounts = [...accounts, newAccount]
    saveAccounts(updatedAccounts)
    
    return newAccount
  }

  const addAccount = (account: SocialAccount) => {
    const updatedAccounts = [...accounts, account]
    saveAccounts(updatedAccounts)
  }

  const removeAccount = (accountId: string) => {
    const updatedAccounts = accounts.filter(acc => acc.accountId !== accountId)
    saveAccounts(updatedAccounts)
  }

  const getAccountsByPlatform = (platform: Platform): SocialAccount[] => {
    return accounts.filter(acc => acc.platform === platform)
  }

  return (
    <AccountsContext.Provider
      value={{
        accounts,
        addAccount,
        removeAccount,
        getAccountsByPlatform,
        connectAccount,
        isLoading,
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
