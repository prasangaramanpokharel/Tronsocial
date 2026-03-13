import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters"
import { redisCache } from "@/lib/upstash/upstash"
import type { Platform } from "@/types/social"

type AccountRow = {
  id: string
  accountId: string
  platform: Platform
  accessToken: string
  lastSyncedAt: string | null
}

// Refresh avatar_url + followers_count for all connected accounts.
// Only re-fetches accounts not synced in the last 4 hours.
export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const rows = await query<AccountRow>(
    `SELECT id, account_id AS "accountId", platform,
            access_token AS "accessToken",
            last_synced_at AS "lastSyncedAt"
     FROM social_accounts
     WHERE user_id = $1
       AND connection_status = 'connected'
       AND (last_synced_at IS NULL OR last_synced_at < NOW() - INTERVAL '4 hours')`,
    [payload.sub]
  )

  if (rows.length === 0) return NextResponse.json({ synced: 0 })

  const results = await Promise.allSettled(
    rows.map(async (row) => {
      const adapter = AdapterFactory.getAdapter(row.platform, row.accessToken, row.accountId)
      const profile = await adapter.fetchProfile()
      await query(
        `UPDATE social_accounts
         SET avatar_url = $1, followers_count = $2, last_synced_at = NOW()
         WHERE id = $3`,
        [profile.avatarUrl ?? null, profile.followersCount, row.id]
      )
    })
  )

  const synced = results.filter((r) => r.status === "fulfilled").length

  if (synced > 0) {
    await redisCache.delete(`accounts:${payload.sub}`)
  }

  return NextResponse.json({ synced })
}
