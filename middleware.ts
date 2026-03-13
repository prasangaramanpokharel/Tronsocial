import { NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth"

export const runtime = "nodejs"

const AUTH_PATHS = ["/login", "/register"]

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  const response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const token = request.cookies.get("auth_token")?.value ?? null

  const isAuthPage = AUTH_PATHS.some((p) => pathname.startsWith(p))
  const isDashboard = pathname.startsWith("/dashboard")
  const isAdmin = pathname.startsWith("/admin")

  if (isDashboard) {
    if (!token) {
      return NextResponse.redirect(new URL("/login", request.url))
    }
    const payload = await verifyToken(token)
    if (!payload) {
      const res = NextResponse.redirect(new URL("/login", request.url))
      res.cookies.set("auth_token", "", { maxAge: 0, path: "/" })
      return res
    }
  }

  if (isAdmin) {
    if (!token) {
      return NextResponse.redirect(new URL("/login", request.url))
    }
    const payload = await verifyToken(token)
    if (!payload) {
      const res = NextResponse.redirect(new URL("/login", request.url))
      res.cookies.set("auth_token", "", { maxAge: 0, path: "/" })
      return res
    }
    if (payload.role !== "admin" && payload.role !== "owner") {
      return NextResponse.redirect(new URL("/dashboard", request.url))
    }
  }

  if (isAuthPage && token) {
    const payload = await verifyToken(token)
    if (payload) {
      return NextResponse.redirect(new URL("/dashboard", request.url))
    }
  }

  return response
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/login", "/register"],
}
