import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { queryOne } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters"
import type { Message, Platform } from "@/types/social"

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const accountId = new URL(request.url).searchParams.get("accountId")
  if (!accountId) {
    return NextResponse.json({ message: "accountId query param is required" }, { status: 400 })
  }

  const account = await queryOne<{
    account_id: string
    platform: string
    access_token: string
    page_id: string | null
  }>(
    "SELECT account_id, platform, access_token, page_id FROM social_accounts WHERE account_id = $1 AND user_id = $2 AND connection_status = 'connected'",
    [accountId, payload.sub]
  )

  if (!account) {
    return NextResponse.json({ message: "Account not found" }, { status: 404 })
  }

  const adapter = AdapterFactory.getAdapter(
    account.platform as Platform,
    account.access_token,
    account.account_id,
    account.page_id ?? undefined
  )

  let messages: Message[] = []

  if (account.platform === "instagram") {
    const igAdapter = adapter as import("@/services/api/adapters/InstagramAdapter").InstagramAdapter
    messages = await igAdapter.fetchMessages().catch(() => [])
  } else {
    messages = await adapter.fetchMessages().catch(() => [])
  }

  messages = messages.map((m) => ({ ...m, accountId: account.account_id }))
  messages.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

  return NextResponse.json({ messages })
}
