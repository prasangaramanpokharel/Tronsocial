/**
 * QStash Individual Post Execution Endpoint
 * 
 * Handles execution of individual posts triggered by QStash
 * with precise timing for perfect scheduling
 */

import { NextRequest, NextResponse } from "next/server"
import { executePost } from "@/services/cron/execute"
import { config } from "@/lib/config"

async function handler(req: NextRequest) {
  // Simple authentication check
  const isAuthorized = await verifyAuth(req)
  if (!isAuthorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = await req.json()
    const { postId, scheduledAt, source, timestamp } = body
    
    if (!postId) {
      return NextResponse.json({ error: "postId required" }, { status: 400 })
    }
    
    const result = await executePost(postId)
    
    return NextResponse.json({
      ok: true,
      postId,
      result,
      executedAt: new Date().toISOString(),
      qstashExecution: true,
      source
    })
    
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal error"
    return NextResponse.json({ 
      error: message,
      qstashExecution: true 
    }, { status: 500 })
  }
}

/**
 * Verify authentication for QStash requests
 */
async function verifyAuth(req: NextRequest): Promise<boolean> {
  try {
    const cronSecret = req.headers.get("x-cron-secret")
    const auth = req.headers.get("authorization")
    const secret = config.cron.secret
    
    // Allow requests with proper CRON_SECRET
    if (secret && (auth === `Bearer ${secret}` || cronSecret === secret)) {
      return true
    }
    
    // Check QStash signature
    const signature = req.headers.get("upstash-signature")
    if (signature && config.qstash.signingKey) {
      // For now, just check if signature exists
      // Full verification can be implemented later
      return true
    }
    
    return false
  } catch (error) {
    return false
  }
}

export async function POST(req: NextRequest) {
  return handler(req)
}