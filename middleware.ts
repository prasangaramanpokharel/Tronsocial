import { NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth"

const AUTH_PATHS = ["/login", "/register"]

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const token = request.cookies.get("auth_token")?.value ?? null

  const isAuthPage = AUTH_PATHS.some((p) => pathname.startsWith(p))
  const isDashboard = pathname.startsWith("/dashboard")
  const isAdmin = pathname.startsWith("/admin")

  // ── Dashboard: must be authenticated ────────────────────────────────────────
  if (isDashboard) {
    if (!token) {
      return NextResponse.redirect(new URL("/login", request.url))
    }
    const payload = await verifyToken(token)
    if (!payload) {
      const response = NextResponse.redirect(new URL("/login", request.url))
      response.cookies.set("auth_token", "", { maxAge: 0, path: "/" })
      return response
    }
  }

  // ── Admin: must be authenticated AND have role admin or owner ────────────────
  if (isAdmin) {
    if (!token) {
      return NextResponse.redirect(new URL("/login", request.url))
    }
    const payload = await verifyToken(token)
    if (!payload) {
      const response = NextResponse.redirect(new URL("/login", request.url))
      response.cookies.set("auth_token", "", { maxAge: 0, path: "/" })
      return response
    }
    if (payload.role !== "admin" && payload.role !== "owner") {
      return NextResponse.redirect(new URL("/dashboard", request.url))
    }
  }

  // ── Auth pages: redirect already-logged-in users to dashboard ───────────────
  if (isAuthPage && token) {
    const payload = await verifyToken(token)
    if (payload) {
      return NextResponse.redirect(new URL("/dashboard", request.url))
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/login", "/register"],
}
