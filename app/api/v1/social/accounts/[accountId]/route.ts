import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ accountId: string }> }
) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { accountId } = await params

  await query("DELETE FROM social_accounts WHERE account_id = $1 AND user_id = $2", [
    accountId,
    payload.sub,
  ])

  return NextResponse.json({ success: true })
}
