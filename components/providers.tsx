"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ThemeProvider } from "@/components/themeProvider"
import { AuthProvider } from "@/contexts/authContext"
import { AccountsProvider } from "@/contexts/accountsContext"
import { Toaster } from "sonner"
import { useState } from "react"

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

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <AuthProvider>
          <AccountsProvider>
            {children}
            <Toaster richColors position="top-right" />
          </AccountsProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}
