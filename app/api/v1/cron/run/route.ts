import { NextRequest, NextResponse } from "next/server"
import { runScheduler } from "@/services/cron/scheduler"

export async function POST(req: NextRequest) {
  const secret = req.headers.get("x-cron-secret")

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
