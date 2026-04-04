import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest, generateAppSecretProof } from "@/lib/auth"
import { queryOne } from "@/lib/db"
import { GRAPH_API_BASE } from "@/lib/constants"
import { config } from "@/lib/config"

export async function POST(request: NextRequest): Promise<NextResponse> {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ message: "Invalid form data" }, { status: 400 })
  }

  const file = formData.get("file") as File | null
  const accountId = formData.get("accountId") as string | null

  if (!file || !accountId) {
    return NextResponse.json({ message: "file and accountId are required" }, { status: 400 })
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
  if (account.platform !== "facebook") {
    return NextResponse.json({ message: "Image attachments only supported for Facebook" }, { status: 400 })
  }
  if (!account.page_id) {
    return NextResponse.json({ message: "No page ID for this account" }, { status: 400 })
  }

  const appSecret = config.facebook.appSecret
  const proof = appSecret
    ? generateAppSecretProof(account.access_token, appSecret)
    : ""

  const fileBuffer = Buffer.from(await file.arrayBuffer())
  const fbForm = new FormData()
  fbForm.append(
    "message",
    JSON.stringify({ attachment: { type: "image", payload: { is_reusable: true } } })
  )
  fbForm.append("filedata", new Blob([fileBuffer], { type: file.type }), file.name)
  fbForm.append("access_token", account.access_token)
  if (proof) fbForm.append("appsecret_proof", proof)

  const res = await fetch(`${GRAPH_API_BASE}/${account.page_id}/message_attachments`, {
    method: "POST",
    body: fbForm,
  })
  const data = await res.json()

  if (data.error) {
    return NextResponse.json({ message: data.error.message }, { status: 400 })
  }

  return NextResponse.json({ attachmentId: data.attachment_id })
}
