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
        // Deduplicate by accountId, keeping the last entry for each
        const deduped = accountsWithDates.reduce((acc: any[], account: any) => {
          const existingIndex = acc.findIndex((a: any) => a.accountId === account.accountId)
          if (existingIndex >= 0) {
            acc[existingIndex] = account
          } else {
            acc.push(account)
          }
          return acc
        }, [])
        // Persist deduplicated list back to localStorage to clean up duplicates
        if (deduped.length !== accountsWithDates.length) {
          console.warn(`Removed ${accountsWithDates.length - deduped.length} duplicate account(s) from storage.`)
          localStorage.setItem("connectedAccounts", JSON.stringify(deduped))
        }
        setAccounts(deduped)
      }
    } catch (error) {
      console.error("Failed to load accounts:", error)
    } finally {
      setIsLoading(false)
    }
  }

  /**
   * addAccount - memoized with useCallback to prevent dependency loop
   * Uses functional state update to avoid needing 'accounts' in dependency array
   * Prevents duplicate accounts by checking accountId
   */
  const addAccount = useCallback((account: SocialAccount) => {
    setAccounts(prevAccounts => {
      // Check if account with same accountId already exists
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

    // Use the memoized addAccount function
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
