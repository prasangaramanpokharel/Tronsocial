import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query, queryOne } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters"
import type { SocialAccount } from "@/types/social"
import { redisCache } from "@/lib/upstash/upstash"
import { checkAccountLimit } from "@/lib/featureGate"

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const cacheKey = `accounts:${payload.sub}`

  const accounts = await redisCache.cache(cacheKey, 60, () =>
    query<SocialAccount & { user_id: string }>(
      `SELECT id, account_id AS "accountId", platform, username, display_name AS "displayName",
       email, avatar_url AS "avatarUrl", followers_count AS "followersCount",
       connection_status AS "connectionStatus",
       connected_at AS "connectedAt",
       last_synced_at AS "lastSyncedAt"
       FROM social_accounts WHERE user_id = $1 ORDER BY connected_at DESC`,
      [payload.sub]
    )
  )

  return NextResponse.json(accounts)
}

export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  // Check account limit before proceeding with connection
  const accountLimitCheck = await checkAccountLimit(payload.sub)
  if (!accountLimitCheck.allowed) {
    return NextResponse.json(
      {
        message: "Account connection limit reached",
        error: `Your ${accountLimitCheck.planName} plan allows ${accountLimitCheck.limit} connected account${accountLimitCheck.limit === 1 ? '' : 's'}. You currently have ${accountLimitCheck.used} account${accountLimitCheck.used === 1 ? '' : 's'} connected. Upgrade your plan to connect more accounts.`,
        planName: accountLimitCheck.planName,
        limit: accountLimitCheck.limit,
        used: accountLimitCheck.used
      },
      { status: 403 }
    )
  }

  const { platform, accessToken, pageId } = await request.json()
  if (!platform || !accessToken) {
    return NextResponse.json({ message: "Platform and accessToken are required" }, { status: 400 })
  }

  const tempId = `${platform}_${Date.now()}`
  const adapter = AdapterFactory.getAdapter(platform, accessToken, tempId, pageId)
  const profile = await adapter.fetchProfile()

  const accountId = `${platform}_${profile.id}`

  // Check if this account_id is already owned by a different user
  const existingOwner = await queryOne<{ user_id: string }>(
    "SELECT user_id FROM social_accounts WHERE account_id = $1",
    [accountId]
  )
  if (existingOwner && existingOwner.user_id !== payload.sub) {
    return NextResponse.json(
      { message: "This social account is already connected to a different user" },
      { status: 409 }
    )
  }

  // Check if user already owns this account (reconnection case) - don't count against limit
  const isReconnection = existingOwner && existingOwner.user_id === payload.sub

  // If it's a new account (not a reconnection), double-check the limit after fetching profile
  if (!isReconnection) {
    const currentAccountLimitCheck = await checkAccountLimit(payload.sub)
    if (!currentAccountLimitCheck.allowed) {
      return NextResponse.json(
        {
          message: "Account connection limit reached",
          error: `Your ${currentAccountLimitCheck.planName} plan allows ${currentAccountLimitCheck.limit} connected account${currentAccountLimitCheck.limit === 1 ? '' : 's'}. You currently have ${currentAccountLimitCheck.used} account${currentAccountLimitCheck.used === 1 ? '' : 's'} connected. Upgrade your plan to connect more accounts.`,
          planName: currentAccountLimitCheck.planName,
          limit: currentAccountLimitCheck.limit,
          used: currentAccountLimitCheck.used
        },
        { status: 403 }
      )
    }
  }

  const [account] = await query(
    `INSERT INTO social_accounts (user_id, account_id, platform, username, display_name, avatar_url,
     followers_count, connection_status, access_token, page_id, connected_at, last_synced_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'connected',$8,$9,NOW(),NOW())
     ON CONFLICT (account_id) DO UPDATE SET
       access_token = EXCLUDED.access_token,
       display_name = EXCLUDED.display_name,
       avatar_url = EXCLUDED.avatar_url,
       followers_count = EXCLUDED.followers_count,
       connection_status = 'connected',
       last_synced_at = NOW()
     RETURNING id, account_id AS "accountId", platform, username, display_name AS "displayName",
     avatar_url AS "avatarUrl", followers_count AS "followersCount",
     connection_status AS "connectionStatus", connected_at AS "connectedAt", last_synced_at AS "lastSyncedAt"`,
    [payload.sub, accountId, platform, profile.username, profile.displayName,
     profile.avatarUrl ?? null, profile.followersCount, accessToken, pageId ?? null]
  )

  await redisCache.delete(`accounts:${payload.sub}`)

  return NextResponse.json(account, { status: 201 })
}
