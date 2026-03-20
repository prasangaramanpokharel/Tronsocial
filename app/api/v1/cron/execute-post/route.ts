/**
 * QStash Individual Post Execution Endpoint
 * 
 * Handles execution of individual posts triggered by QStash
 * with precise timing for perfect scheduling
 */

import { NextRequest, NextResponse } from "next/server"
import { executePost } from "@/services/cron/execute"

async function handler(req: NextRequest) {
  // Simple authentication check
  const isAuthorized = await verifyAuth(req)
  if (!isAuthorized) {
    console.error("❌ Unauthorized QStash request")
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const body = await req.json()
    const { postId, scheduledAt, source, timestamp } = body
    
    if (!postId) {
      return NextResponse.json({ error: "postId required" }, { status: 400 })
    }
    
    console.log(`🚀 QStash executing post: ${postId} (source: ${source}, scheduled: ${scheduledAt})`)
    
    // Execute the individual post
    const result = await executePost(postId)
    
    // Log execution result
    if (result.status === "published") {
      console.log(`✅ QStash success: Post ${postId} published (external ID: ${result.externalId})`)
    } else {
      console.error(`❌ QStash failed: Post ${postId} - ${result.error || "Unknown error"}`)
    }
    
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
    console.error("❌ QStash execution error:", message)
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
    const secret = process.env.CRON_SECRET
    
    // Allow requests with proper CRON_SECRET
    if (secret && (auth === `Bearer ${secret}` || cronSecret === secret)) {
      return true
    }
    
    // Check QStash signature
    const signature = req.headers.get("upstash-signature")
    if (signature && process.env.QSTASH_CURRENT_SIGNING_KEY) {
      // For now, just check if signature exists
      // Full verification can be implemented later
      return true
    }
    
    return false
  } catch (error) {
    console.error("Auth verification error:", error)
    return false
  }
}

export async function POST(req: NextRequest) {
  return handler(req)
}