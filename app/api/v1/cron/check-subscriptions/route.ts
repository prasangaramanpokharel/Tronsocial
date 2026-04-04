import { NextRequest, NextResponse } from "next/server"
import { query, queryOne } from "@/lib/db"
import { config } from "@/lib/config"

export async function POST(req: NextRequest) {
  const secret = config.cron.secret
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
    // Check for expired subscriptions and deactivate them
    const expiredCount = await query<{ count: string }>(
      `UPDATE subscription_enrollments 
       SET is_active = FALSE, updated_at = NOW()
       WHERE is_active = TRUE 
         AND expires_at IS NOT NULL 
         AND expires_at <= NOW()
       RETURNING id`
    )

    // Get users who were downgraded for logging
    const downgraded = await query<{ user_id: string, subscription_name: string }>(
      `SELECT se.user_id, s.name as subscription_name
       FROM subscription_enrollments se
       JOIN subscriptions s ON s.id = se.subscription_id
       WHERE se.is_active = FALSE 
         AND se.updated_at >= NOW() - INTERVAL '1 minute'
         AND se.expires_at IS NOT NULL 
         AND se.expires_at <= NOW()`
    )

    return NextResponse.json({ 
      success: true, 
      expired_subscriptions: expiredCount.length,
      downgraded_users: downgraded.length,
      timestamp: new Date().toISOString()
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  return POST(req)
}