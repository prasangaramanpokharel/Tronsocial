"use client"

import React, { createContext, useContext, useState, useEffect } from "react"
import { User, AuthState } from "@/types/auth"

interface AuthContextType extends AuthState {
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  signUp: (email: string, password: string, name: string) => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    isAuthenticated: false,
    isLoading: true,
  })

  useEffect(() => {
    // Check for stored auth token and validate
    checkAuth()
  }, [])

  const checkAuth = async () => {
    try {
      // TODO: Implement actual auth check with backend
      const token = localStorage.getItem("authToken")
      
      if (token) {
        // Mock user data - replace with actual API call
        const user: User = {
          id: "user_123",
          email: "demo@example.com",
          name: "Demo User",
          avatarUrl: "https://via.placeholder.com/150",
          role: "owner",
        }
        
        setAuthState({
          user,
          isAuthenticated: true,
          isLoading: false,
        })
      } else {
        setAuthState({
          user: null,
          isAuthenticated: false,
          isLoading: false,
        })
      }
    } catch (error) {
      console.error("Auth check failed:", error)
      setAuthState({
        user: null,
        isAuthenticated: false,
        isLoading: false,
      })
    }
  }

  const login = async (email: string, password: string) => {
    try {
      // TODO: Implement actual login API call
      // const response = await fetch('/api/auth/login', {...})
      
      // Mock login
      const user: User = {
        id: "user_123",
        email,
        name: "Demo User",
        role: "owner",
      }

      localStorage.setItem("authToken", "mock_token_123")
      
      setAuthState({
        user,
        isAuthenticated: true,
        isLoading: false,
      })
    } catch (error) {
      console.error("Login failed:", error)
      throw error
    }
  }

  const signUp = async (email: string, password: string, name: string) => {
    try {
      // TODO: Implement actual signup API call
      // const response = await fetch('/api/auth/signup', {...})
      
      // Mock signup
      const user: User = {
        id: `user_${Date.now()}`,
        email,
        name,
        role: "owner",
      }

      localStorage.setItem("authToken", `mock_token_${Date.now()}`)
      
      setAuthState({
        user,
        isAuthenticated: true,
        isLoading: false,
      })
    } catch (error) {
      console.error("Signup failed:", error)
      throw error
    }
  }

  const logout = async () => {
    try {
      // TODO: Implement actual logout API call
      localStorage.removeItem("authToken")
      
      setAuthState({
        user: null,
        isAuthenticated: false,
        isLoading: false,
      })
    } catch (error) {
      console.error("Logout failed:", error)
      throw error
    }
  }

  return (
    <AuthContext.Provider
      value={{
        ...authState,
        login,
        logout,
        signUp,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
