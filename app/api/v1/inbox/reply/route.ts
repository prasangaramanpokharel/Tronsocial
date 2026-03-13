import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { queryOne } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters"
import type { Platform } from "@/types/social"

export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const body: { accountId: string; type: "comment" | "message"; targetId: string; content?: string; attachmentId?: string } = await request.json()

  if (!body.accountId || !body.type || !body.targetId || (!body.content && !body.attachmentId)) {
    return NextResponse.json({ message: "accountId, type, targetId, and content or attachmentId are required" }, { status: 400 })
  }

  const account = await queryOne<{
    account_id: string
    platform: string
    access_token: string
    page_id: string | null
  }>(
    "SELECT account_id, platform, access_token, page_id FROM social_accounts WHERE account_id = $1 AND user_id = $2 AND connection_status = 'connected'",
    [body.accountId, payload.sub]
  )

  if (!account) return NextResponse.json({ message: "Account not found" }, { status: 404 })

  const adapter = AdapterFactory.getAdapter(
    account.platform as Platform,
    account.access_token,
    account.account_id,
    account.page_id ?? undefined
  )

  if (body.type === "comment") {
    if (!body.content) {
      return NextResponse.json({ message: "content is required for comment replies" }, { status: 400 })
    }
    try {
      await adapter.replyToComment(body.targetId, body.content)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      return NextResponse.json({ message: `Failed to send reply: ${msg}` }, { status: 500 })
    }
  } else {
    if (!body.content && !body.attachmentId) {
      return NextResponse.json({ message: "content or attachmentId is required for messages" }, { status: 400 })
    }
    try {
      await adapter.sendMessage(body.targetId, body.content ?? "", body.attachmentId)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      return NextResponse.json({ message: `Failed to send reply: ${msg}` }, { status: 500 })
    }
  }

  return NextResponse.json({ message: "Reply sent" })
}
