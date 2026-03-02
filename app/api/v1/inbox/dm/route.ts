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

  if (account.platform === "instagram") {
    return NextResponse.json({ messages: [], info: "Instagram direct messages require advanced API access which is not available." })
  }

  const adapter = AdapterFactory.getAdapter(
    account.platform as Platform,
    account.access_token,
    account.account_id,
    account.page_id ?? undefined
  )

  let messages: Message[] = []

  try {
    messages = await adapter.fetchMessages()
  } catch (err: any) {
    return NextResponse.json({ message: err.message || "Failed to fetch messages" }, { status: 502 })
  }

  messages = messages.map((m) => ({ ...m, accountId: account.account_id }))
  messages.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

  return NextResponse.json({ messages })
}
