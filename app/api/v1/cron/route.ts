import { NextRequest, NextResponse } from "next/server"
import { runScheduler, runRecurringPosts, runEvergreenQueue } from "@/services/cron/scheduler"

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  const auth = req.headers.get("authorization")
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const [scheduled, recurring, evergreen] = await Promise.all([
      runScheduler(),
      runRecurringPosts(),
      runEvergreenQueue(),
    ])
    return NextResponse.json({ ok: true, scheduled, recurring, evergreen })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
