import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { queryOne } from "@/lib/db"
import { FacebookAdapter } from "@/services/api/adapters/facebookAdapter"
import { InstagramAdapter } from "@/services/api/adapters/InstagramAdapter"
import type { Platform } from "@/types/social"

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const accountId = searchParams.get("accountId")
  const conversationId = searchParams.get("conversationId")

  if (!accountId || !conversationId) {
    return NextResponse.json({ message: "accountId and conversationId are required" }, { status: 400 })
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

  if (!account) return NextResponse.json({ message: "Account not found" }, { status: 404 })

  if (account.platform !== "facebook" && account.platform !== "instagram") {
    return NextResponse.json({ message: "Only Facebook and Instagram conversations supported" }, { status: 400 })
  }

  try {
    if (account.platform === "instagram") {
      const adapter = new InstagramAdapter(account.access_token, account.account_id, account.page_id ?? undefined)
      const thread = await adapter.fetchConversationThread(conversationId)
      return NextResponse.json({ thread })
    }

    const adapter = new FacebookAdapter(account.access_token, account.account_id, account.page_id ?? undefined)
    const thread = await adapter.fetchConversationThread(conversationId)
    return NextResponse.json({ thread })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to fetch thread"
    return NextResponse.json({ message: msg }, { status: 502 })
  }
}
