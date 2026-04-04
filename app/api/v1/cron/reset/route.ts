import { NextRequest, NextResponse } from "next/server"
import { resetStuckPosts } from "@/services/cron/scheduler"
import { config } from "@/lib/config"

function isAuthorized(req: NextRequest): boolean {
  const secret = config.cron.secret
  if (!secret) return false

  const authHeader = req.headers.get("authorization")
  if (authHeader === `Bearer ${secret}`) return true

  const headerSecret = req.headers.get("x-cron-secret")
  if (headerSecret === secret) return true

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
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  return handleReset(req)
}
