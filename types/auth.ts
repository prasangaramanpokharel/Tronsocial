export interface User {
  id: string
  email: string
  name: string
  avatarUrl?: string
  role: "owner" | "admin" | "member"
  createdAt?: string
}

export interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
}

export interface JWTPayload {
  sub: string
  email: string
  name: string
  role: "owner" | "admin" | "member"
  avatarUrl?: string
}
