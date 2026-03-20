import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { redisCache } from "@/lib/upstash/upstash"

export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  // Clear the accounts cache for the current user
  await redisCache.delete(`accounts:${payload.sub}`)

  return NextResponse.json({ message: "Cache cleared successfully" })
}