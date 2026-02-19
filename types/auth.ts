export interface User {
  id: string
  email: string
  name: string
  avatarUrl?: string
  role: "owner" | "admin" | "member"
}

export interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
}
