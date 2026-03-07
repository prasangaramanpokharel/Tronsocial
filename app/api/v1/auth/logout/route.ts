import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"

export async function POST(request: NextRequest) {
  // Invalidate the user_tokens row so storage-auth tokens are also cleared
  const token = getTokenFromRequest(request)
  if (token) {
    const payload = await verifyToken(token)
    if (payload?.sub) {
      await query("DELETE FROM user_tokens WHERE user_id = $1", [payload.sub]).catch(() => {
        // Non-fatal: proceed with cookie clear even if DB delete fails
      })
    }
  }

  const response = NextResponse.json({ success: true })
  response.cookies.set("auth_token", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  })
  return response
}
