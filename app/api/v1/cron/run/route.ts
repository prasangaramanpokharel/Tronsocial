import { NextRequest, NextResponse } from "next/server"
import { runScheduler } from "@/services/cron/scheduler"

async function handleCron(req: NextRequest) {
  const secret =
    req.headers.get("x-cron-secret") ||
    new URL(req.url).searchParams.get("secret")

  if (!secret || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const result = await runScheduler()
    return NextResponse.json(result)
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  return handleCron(req)
}

export async function POST(req: NextRequest) {
  return handleCron(req)
}
