import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { redisCache } from "@/lib/upstash/upstash"

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ accountId: string }> }
) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { accountId } = await params

  const existing = await query<{ platform: string }>(
    `SELECT platform FROM social_accounts WHERE account_id = $1 AND user_id = $2`,
    [accountId, payload.sub]
  )
  if (existing.length === 0) return NextResponse.json({ message: "Not found" }, { status: 404 })

  const platform = existing[0].platform

  await query(
    `DELETE FROM post_stats WHERE account_id = $1`,
    [accountId]
  )

  await query(
    `DELETE FROM posts
     WHERE user_id = $1 AND platform = $2
       AND id NOT IN (
         SELECT DISTINCT p.id FROM posts p
         JOIN social_accounts sa ON sa.platform = p.platform
         WHERE sa.user_id = $1 AND sa.connection_status = 'connected'
           AND sa.account_id != $3
       )`,
    [payload.sub, platform, accountId]
  )

  await query(
    `DELETE FROM account_analytics WHERE account_id = $1`,
    [accountId]
  )

  await query(
    `DELETE FROM social_accounts WHERE account_id = $1 AND user_id = $2`,
    [accountId, payload.sub]
  )

  const cachePatterns = [
    `accounts:${payload.sub}`,
    `analytics:${payload.sub}:7d:all`,
    `analytics:${payload.sub}:30d:all`,
    `analytics:${payload.sub}:90d:all`,
    `analytics:${payload.sub}:7d:${platform}`,
    `analytics:${payload.sub}:30d:${platform}`,
    `analytics:${payload.sub}:90d:${platform}`,
    `analytics:growth:${payload.sub}:7d`,
    `analytics:growth:${payload.sub}:30d`,
    `analytics:growth:${payload.sub}:90d`,
    `analytics:best-times:${payload.sub}:7d`,
    `analytics:best-times:${payload.sub}:30d`,
    `analytics:best-times:${payload.sub}:90d`,
    `analytics:content-types:${payload.sub}:7d`,
    `analytics:content-types:${payload.sub}:30d`,
    `analytics:content-types:${payload.sub}:90d`,
  ]

  await Promise.all(cachePatterns.map((k) => redisCache.delete(k)))

  return NextResponse.json({ success: true })
}
