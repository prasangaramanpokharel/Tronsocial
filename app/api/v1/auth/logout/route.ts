import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { config } from "@/lib/config"

export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  if (token) {
    const payload = await verifyToken(token)
    if (payload?.sub) {
      await query("DELETE FROM user_tokens WHERE user_id = $1", [payload.sub]).catch(() => {})
    }
  }

  const response = NextResponse.json({ success: true })
  response.cookies.set("auth_token", "", {
    httpOnly: true,
    secure: config.app.isProduction,
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  })
  return response
}
