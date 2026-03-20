import { NextRequest, NextResponse } from "next/server"
import { runScheduler, runRecurringPosts, runEvergreenQueue } from "@/services/cron/scheduler"

async function handleCronExecution(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  const auth = req.headers.get("authorization")
  const cronSecret = req.headers.get("x-cron-secret")
  
  // Support both Bearer token and x-cron-secret header
  const isAuthorized = secret && (
    auth === `Bearer ${secret}` || 
    cronSecret === secret
  )
  
  if (!isAuthorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    // Log QStash execution for testing
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {}
    if (body.test || body.source?.includes("qstash")) {
      console.log("🔔 QStash triggered cron execution:", {
        timestamp: new Date().toISOString(),
        source: body.source || "unknown",
        test: body.test || false
      })
    }

    const [scheduled, recurring, evergreen] = await Promise.all([
      runScheduler(),
      runRecurringPosts(),
      runEvergreenQueue(),
    ])
    
    const result = { 
      ok: true, 
      scheduled, 
      recurring, 
      evergreen,
      ...(body.test && { 
        qstash_test: true, 
        execution_time: new Date().toISOString() 
      })
    }
    
    return NextResponse.json(result)
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  return handleCronExecution(req)
}

export async function POST(req: NextRequest) {
  return handleCronExecution(req)
}
