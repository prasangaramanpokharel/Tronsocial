import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { queryOne, query } from "@/lib/db"

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ accountId: string }> }
) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { accountId } = await params

  const account = await queryOne(
    "SELECT id FROM social_accounts WHERE account_id = $1 AND user_id = $2",
    [accountId, payload.sub]
  )
  if (!account) return NextResponse.json({ message: "Account not found" }, { status: 404 })

  await query("DELETE FROM social_accounts WHERE account_id = $1 AND user_id = $2", [
    accountId,
    payload.sub,
  ])

  return NextResponse.json({ success: true })
}
