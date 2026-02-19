import { NextRequest, NextResponse } from "next/server"

/**
 * Disconnect a social media account
 * DELETE /api/social/disconnect/[accountId]
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ accountId: string }> }
) {
  try {
    const { accountId } = await params

    if (!accountId) {
      return NextResponse.json(
        { message: "Account ID is required" },
        { status: 400 }
      )
    }

    // In production, remove from database and revoke tokens
    // const account = await db.socialAccounts.findUnique({ where: { accountId } })
    // if (account) {
    //   const adapter = AdapterFactory.getAdapter(account.platform, account.accessToken)
    //   await adapter.disconnect()
    //   await db.socialAccounts.delete({ where: { accountId } })
    // }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Failed to disconnect account:", error)
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Failed to disconnect account",
      },
      { status: 500 }
    )
  }
}
