/**
 * QStash Integration for Perfect Scheduling
 * 
 * Provides precise scheduling with 30-second accuracy as fallback
 * after Vercel cron (1-minute intervals). Ensures posts publish
 * at exactly the scheduled time for all platforms.
 */

import { Client } from "@upstash/qstash"
import { query } from "@/lib/db"

// QStash Configuration
const qstashConfig = {
  baseUrl: process.env.QSTASH_URL || "https://qstash-eu-central-1.upstash.io",
  token: process.env.QSTASH_TOKEN || "",
}

// Initialize QStash client
let qstashClient: Client | null = null
function getQStashClient(): Client {
  if (!qstashClient && qstashConfig.token) {
    qstashClient = new Client(qstashConfig)
  }
  if (!qstashClient) {
    throw new Error("QStash not configured. Set QSTASH_URL and QSTASH_TOKEN environment variables.")
  }
  return qstashClient
}

export interface QStashScheduleOptions {
  postId: string
  scheduledAt: Date
  retryAttempts?: number
  priority?: "high" | "normal" | "low"
}

export interface QStashScheduleResult {
  messageId: string
  scheduledAt: Date
  method: "immediate" | "delay" | "cron"
  success: boolean
}

/**
 * Schedule a post for exact-time execution using QStash
 */
export async function schedulePostWithQStash(options: QStashScheduleOptions): Promise<QStashScheduleResult> {
  const { postId, scheduledAt, retryAttempts = 3, priority = "normal" } = options
  
  const now = new Date()
  const delayMs = scheduledAt.getTime() - now.getTime()
  
  // If scheduled for immediate execution (within 30 seconds)
  if (delayMs <= 30 * 1000) {
    return scheduleImmediate(postId, scheduledAt, priority)
  }
  
  // If scheduled for near future (within 1 hour), use delay
  if (delayMs <= 60 * 60 * 1000) {
    return scheduleWithDelay(postId, scheduledAt, delayMs, priority, retryAttempts)
  }
  
  // For far future posts, use cron expression
  return scheduleWithCron(postId, scheduledAt, priority, retryAttempts)
}

/**
 * Schedule immediate execution (within 30 seconds)
 */
async function scheduleImmediate(
  postId: string, 
  scheduledAt: Date, 
  priority: "high" | "normal" | "low"
): Promise<QStashScheduleResult> {
  try {
    const client = getQStashClient()
    const endpoint = `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/cron/execute-post`
    
    const response = await client.publish({
      url: endpoint,
      headers: {
        "x-cron-secret": process.env.CRON_SECRET || "",
        "Content-Type": "application/json",
        "x-qstash-priority": priority,
      },
      body: JSON.stringify({
        postId,
        scheduledAt: scheduledAt.toISOString(),
        source: "qstash-immediate",
        timestamp: new Date().toISOString(),
      })
    })
    
    console.log(`✅ QStash immediate schedule: Post ${postId} scheduled for immediate execution`)
    
    return {
      messageId: response.messageId,
      scheduledAt,
      method: "immediate",
      success: true
    }
  } catch (error) {
    console.error("❌ QStash immediate scheduling failed:", error)
    throw error
  }
}

/**
 * Schedule with precise delay (up to 1 hour)
 */
async function scheduleWithDelay(
  postId: string,
  scheduledAt: Date,
  delayMs: number,
  priority: "high" | "normal" | "low",
  retryAttempts: number
): Promise<QStashScheduleResult> {
  try {
    const client = getQStashClient()
    const endpoint = `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/cron/execute-post`
    const delaySec = Math.ceil(delayMs / 1000)
    
    const response = await client.publish({
      url: endpoint,
      delay: delaySec,
      retries: retryAttempts,
      headers: {
        "x-cron-secret": process.env.CRON_SECRET || "",
        "Content-Type": "application/json",
        "x-qstash-priority": priority,
      },
      body: JSON.stringify({
        postId,
        scheduledAt: scheduledAt.toISOString(),
        source: "qstash-delay",
        delaySeconds: delaySec,
        timestamp: new Date().toISOString(),
      })
    })
    
    console.log(`✅ QStash delay schedule: Post ${postId} scheduled for ${delaySec}s delay (${scheduledAt.toISOString()})`)
    
    return {
      messageId: response.messageId,
      scheduledAt,
      method: "delay",
      success: true
    }
  } catch (error) {
    console.error("❌ QStash delay scheduling failed:", error)
    throw error
  }
}

/**
 * Schedule with cron expression (for far future posts)
 */
async function scheduleWithCron(
  postId: string,
  scheduledAt: Date,
  priority: "high" | "normal" | "low",
  retryAttempts: number
): Promise<QStashScheduleResult> {
  try {
    const client = getQStashClient()
    const endpoint = `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/cron/execute-post`
    
    // Create cron expression for exact datetime
    const minute = scheduledAt.getMinutes()
    const hour = scheduledAt.getHours()
    const day = scheduledAt.getDate()
    const month = scheduledAt.getMonth() + 1
    const cronExpression = `${minute} ${hour} ${day} ${month} *`
    
    const response = await client.publish({
      url: endpoint,
      cron: cronExpression,
      retries: retryAttempts,
      headers: {
        "x-cron-secret": process.env.CRON_SECRET || "",
        "Content-Type": "application/json",
        "x-qstash-priority": priority,
      },
      body: JSON.stringify({
        postId,
        scheduledAt: scheduledAt.toISOString(),
        source: "qstash-cron",
        cronExpression,
        timestamp: new Date().toISOString(),
      })
    })
    
    console.log(`✅ QStash cron schedule: Post ${postId} scheduled with cron "${cronExpression}" for ${scheduledAt.toISOString()}`)
    
    return {
      messageId: response.messageId,
      scheduledAt,
      method: "cron",
      success: true
    }
  } catch (error) {
    console.error("❌ QStash cron scheduling failed:", error)
    throw error
  }
}

/**
 * Schedule all pending posts that need QStash precision
 * Called as fallback after Vercel cron
 */
export async function scheduleUpcomingPostsWithQStash(): Promise<{
  scheduled: number
  failed: number
  results: QStashScheduleResult[]
}> {
  console.log("🔍 QStash: Checking for posts needing precise scheduling...")
  
  try {
    // Find posts scheduled within next 2 hours that need precise timing
    const upcomingPosts = await query<{
      id: string
      scheduled_at: string
      content: string
      platform: string
    }>(`
      SELECT id, scheduled_at, content, platform
      FROM posts 
      WHERE status = 'scheduled' 
        AND scheduled_at > NOW() 
        AND scheduled_at <= NOW() + INTERVAL '2 hours'
        AND qstash_message_id IS NULL
      ORDER BY scheduled_at ASC
      LIMIT 50
    `)
    
    if (upcomingPosts.length === 0) {
      console.log("✅ QStash: No posts need precise scheduling")
      return { scheduled: 0, failed: 0, results: [] }
    }
    
    console.log(`📅 QStash: Found ${upcomingPosts.length} posts for precise scheduling`)
    
    const results: QStashScheduleResult[] = []
    let scheduled = 0
    let failed = 0
    
    for (const post of upcomingPosts) {
      try {
        const scheduledAt = new Date(post.scheduled_at)
        const result = await schedulePostWithQStash({
          postId: post.id,
          scheduledAt,
          priority: "high", // High priority for precise timing
          retryAttempts: 3
        })
        
        // Store QStash message ID in database
        await query(`
          UPDATE posts 
          SET qstash_message_id = $1, updated_at = NOW()
          WHERE id = $2
        `, [result.messageId, post.id])
        
        results.push(result)
        scheduled++
        
        console.log(`✅ QStash scheduled: ${post.id} (${result.method}) -> ${result.messageId}`)
        
      } catch (error) {
        console.error(`❌ QStash failed for post ${post.id}:`, error)
        failed++
      }
    }
    
    console.log(`📊 QStash Summary: ${scheduled} scheduled, ${failed} failed`)
    
    return { scheduled, failed, results }
    
  } catch (error) {
    console.error("❌ QStash batch scheduling failed:", error)
    return { scheduled: 0, failed: 1, results: [] }
  }
}

/**
 * Cancel QStash scheduled message
 */
export async function cancelQStashSchedule(messageId: string): Promise<boolean> {
  try {
    const client = getQStashClient()
    
    // Delete the scheduled message
    const response = await fetch(`${qstashConfig.baseUrl}/v2/messages/${messageId}`, {
      method: "DELETE",
      headers: {
        "Authorization": `Bearer ${qstashConfig.token}`
      }
    })
    
    if (response.ok) {
      console.log(`✅ QStash: Cancelled scheduled message ${messageId}`)
      return true
    } else {
      console.error(`❌ QStash: Failed to cancel message ${messageId}:`, response.status)
      return false
    }
  } catch (error) {
    console.error("❌ QStash cancel failed:", error)
    return false
  }
}

/**
 * List all active QStash schedules
 */
export async function listQStashSchedules(): Promise<any[]> {
  try {
    const response = await fetch(`${qstashConfig.baseUrl}/v2/schedules`, {
      headers: {
        "Authorization": `Bearer ${qstashConfig.token}`
      }
    })
    
    if (response.ok) {
      return await response.json()
    } else {
      console.error("❌ Failed to list QStash schedules:", response.status)
      return []
    }
  } catch (error) {
    console.error("❌ QStash list schedules failed:", error)
    return []
  }
}

/**
 * Health check for QStash integration
 */
export async function qstashHealthCheck(): Promise<{
  configured: boolean
  connected: boolean
  error?: string
}> {
  try {
    if (!qstashConfig.token) {
      return { configured: false, connected: false, error: "QSTASH_TOKEN not set" }
    }
    
    const client = getQStashClient()
    const testEndpoint = `${process.env.NEXT_PUBLIC_APP_URL}/api/v1/health`
    
    // Test basic connectivity
    await client.publish({
      url: testEndpoint,
      delay: 1, // 1 second delay
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ test: true, source: "qstash-health-check" })
    })
    
    return { configured: true, connected: true }
    
  } catch (error) {
    return {
      configured: !!qstashConfig.token,
      connected: false,
      error: error instanceof Error ? error.message : "Unknown error"
    }
  }
}

export default {
  schedulePostWithQStash,
  scheduleUpcomingPostsWithQStash,
  cancelQStashSchedule,
  listQStashSchedules,
  qstashHealthCheck,
}