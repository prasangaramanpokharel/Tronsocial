"use client"

import { useCallback, useRef, useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ThemeProvider } from "@/components/layout/ThemeProvider"
import { AuthProvider } from "@/contexts/authContext"
import { AccountsProvider, useAccounts } from "@/contexts/accountsContext"
import { Toaster } from "sonner"

function AuthProviderWithClear({ queryClient, children }: { queryClient: QueryClient; children: React.ReactNode }) {
  const { clearAccounts, refreshAccounts } = useAccounts()

  const handleLogout = useCallback(() => {
    clearAccounts()
    queryClient.clear()
  }, [clearAccounts, queryClient])

  const handleAuthSuccess = useCallback(() => {
    refreshAccounts()
  }, [refreshAccounts])

  return (
    <AuthProvider onLogout={handleLogout} onAuthSuccess={handleAuthSuccess}>
      {children}
    </AuthProvider>
  )
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            refetchOnWindowFocus: false,
          },
        },
      })
  )

  const queryClientRef = useRef(queryClient)

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <AccountsProvider>
          <AuthProviderWithClear queryClient={queryClientRef.current}>
            {children}
            <Toaster richColors position="top-right" />
          </AuthProviderWithClear>
        </AccountsProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}
