import { NextRequest, NextResponse } from "next/server"
import { resetStuckPosts } from "@/services/cron/scheduler"

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false

  const authHeader = req.headers.get("authorization")
  if (authHeader === `Bearer ${secret}`) return true

  const headerSecret = req.headers.get("x-cron-secret")
  if (headerSecret === secret) return true

  const querySecret = new URL(req.url).searchParams.get("secret")
  if (querySecret === secret) return true

  return false
}

async function handleReset(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const reset = await resetStuckPosts()
    return NextResponse.json({ ok: true, reset })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal error"
    console.error("[cron/reset] error:", message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  return handleReset(req)
}

export async function POST(req: NextRequest) {
  return handleReset(req)
}
