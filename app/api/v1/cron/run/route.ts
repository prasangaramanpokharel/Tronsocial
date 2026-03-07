import { NextRequest, NextResponse } from "next/server"
import { runScheduler } from "@/services/cron/scheduler"

/**
 * POST/GET /api/v1/cron/run
 *
 * Called every minute by Vercel Cron Jobs (configured in vercel.json).
 * Also usable as a manual trigger for local dev or admin purposes.
 *
 * Auth: Vercel automatically sends
 *   Authorization: Bearer <CRON_SECRET>
 * when invoking cron routes. Set CRON_SECRET in your Vercel project
 * environment variables. The same secret also works via the
 * x-cron-secret header for local testing.
 */

function isAuthorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false

  // Vercel Cron sends: Authorization: Bearer <secret>
  const authHeader = req.headers.get("authorization")
  if (authHeader === `Bearer ${secret}`) return true

  // Local dev / manual trigger: x-cron-secret header or ?secret= query param
  const headerSecret = req.headers.get("x-cron-secret")
  if (headerSecret === secret) return true

  const querySecret = new URL(req.url).searchParams.get("secret")
  if (querySecret === secret) return true

  return false
}

async function handleCron(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const result = await runScheduler()
    return NextResponse.json({ ok: true, ...result })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal error"
    console.error("[cron/run] error:", message)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  return handleCron(req)
}

export async function POST(req: NextRequest) {
  return handleCron(req)
}
