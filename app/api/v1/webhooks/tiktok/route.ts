import { NextRequest, NextResponse } from "next/server"
import { query } from "@/lib/db"
import crypto from "crypto"

export async function GET(request: NextRequest) {
  const challenge = request.nextUrl.searchParams.get("challenge")
  if (challenge) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    })
  }
  return NextResponse.json({ ok: true })
}

export async function POST(request: NextRequest) {
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET
  if (!clientSecret) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 })
  }

  const rawBody = await request.text()

  const signature = request.headers.get("x-tiktok-signature") || ""
  const expected = `sha256=${crypto
    .createHmac("sha256", clientSecret)
    .update(rawBody)
    .digest("hex")}`

  if (signature && signature !== expected) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 })
  }

  let payload: TikTokWebhookPayload
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  try {
    await handleTikTokEvent(payload)
  } catch (err) {
    console.error("[TikTok webhook] handler error:", err)
  }

  return NextResponse.json({ ok: true })
}

interface TikTokWebhookPayload {
  event?: string
  type?: string
  open_id?: string
  video?: {
    id?: string
    status?: string
  }
  [key: string]: unknown
}

async function handleTikTokEvent(payload: TikTokWebhookPayload) {
  const eventType = payload.event || payload.type || "unknown"

  switch (eventType) {
    case "user.revoke_authorization":
    case "user_revoke_authorization": {
      const openId = payload.open_id
      if (openId) {
        await query(
          `UPDATE social_accounts
             SET connection_status = 'disconnected', access_token = '', refresh_token = NULL
           WHERE account_id = $1 AND platform = 'tiktok'`,
          [`tiktok_${openId}`]
        )
      }
      break
    }

    case "video.upload":
    case "video_upload": {
      const videoId = payload.video?.id
      const status = payload.video?.status
      if (videoId && status) {
        const postStatus =
          status === "PUBLISHED" || status === "PUBLIC_POST"
            ? "published"
            : status === "FAILED" || status === "CANCELED"
            ? "failed"
            : "processing"

        await query(
          `UPDATE posts
             SET status = $1, updated_at = NOW()
           WHERE platform_post_id = $2 AND platform = 'tiktok'`,
          [postStatus, videoId]
        )
      }
      break
    }

    default:
      console.log("[TikTok webhook] unhandled event:", eventType, JSON.stringify(payload))
      break
  }
}
