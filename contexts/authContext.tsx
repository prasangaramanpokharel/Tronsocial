"use client"

import React, { createContext, useContext, useState, useEffect } from "react"
import { User, AuthState } from "@/types/auth"

interface AuthContextType extends AuthState {
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  signUp: (email: string, password: string, name: string) => Promise<void>
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    isAuthenticated: false,
    isLoading: true,
  })

  useEffect(() => {
    checkAuth()
  }, [])

  const checkAuth = async () => {
    try {
      const res = await fetch("/api/v1/auth/me")
      if (res.ok) {
        const user: User = await res.json()
        setAuthState({ user, isAuthenticated: true, isLoading: false })
      } else {
        setAuthState({ user: null, isAuthenticated: false, isLoading: false })
      }
    } catch {
      setAuthState({ user: null, isAuthenticated: false, isLoading: false })
    }
  }

  const login = async (email: string, password: string) => {
    const res = await fetch("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    })
    let data: { message?: string; user?: User } = {}
    try { data = await res.json() } catch { }
    if (!res.ok) throw new Error(data.message || "Login failed")
    setAuthState({ user: data.user ?? null, isAuthenticated: true, isLoading: false })
  }

  const signUp = async (email: string, password: string, name: string) => {
    const res = await fetch("/api/v1/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    })
    let data: { message?: string; user?: User } = {}
    try { data = await res.json() } catch { }
    if (!res.ok) throw new Error(data.message || "Registration failed")
    setAuthState({ user: data.user ?? null, isAuthenticated: true, isLoading: false })
  }

  const logout = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" })
    try { localStorage.removeItem("connectedAccounts") } catch { }
    setAuthState({ user: null, isAuthenticated: false, isLoading: false })
  }

  return (
    <AuthContext.Provider value={{ ...authState, login, logout, signUp, refreshUser: checkAuth }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) throw new Error("useAuth must be used within an AuthProvider")
  return context
}
