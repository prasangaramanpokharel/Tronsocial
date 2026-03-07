import { NextRequest, NextResponse } from "next/server"
import { query } from "@/lib/db"
import crypto from "crypto"

// ─── TikTok Webhook Verification (GET) ───────────────────────────────────────
// TikTok sends GET with ?challenge= to verify the callback URL.
// Respond with the exact challenge value as plain text.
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

// ─── TikTok Webhook Events (POST) ────────────────────────────────────────────
// TikTok signs each payload with HMAC-SHA256 using the client secret.
// Header: x-tiktok-signature  (format: sha256=<hex>)
export async function POST(request: NextRequest) {
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET
  if (!clientSecret) {
    return NextResponse.json({ error: "Webhook not configured" }, { status: 500 })
  }

  // Read raw body for signature verification
  const rawBody = await request.text()

  // Verify signature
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

  // Handle events
  try {
    await handleTikTokEvent(payload)
  } catch (err) {
    console.error("[TikTok webhook] handler error:", err)
    // Still return 200 so TikTok does not retry indefinitely
  }

  return NextResponse.json({ ok: true })
}

// ─── Event Handler ────────────────────────────────────────────────────────────

interface TikTokWebhookPayload {
  event?: string
  type?: string
  // user authorization events
  open_id?: string
  // video events
  video?: {
    id?: string
    status?: string
  }
  // generic extra fields
  [key: string]: unknown
}

async function handleTikTokEvent(payload: TikTokWebhookPayload) {
  const eventType = payload.event || payload.type || "unknown"

  switch (eventType) {
    // ── User revoked authorization ──────────────────────────────────────────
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

    // ── Video upload status changed ─────────────────────────────────────────
    case "video.upload":
    case "video_upload": {
      const videoId = payload.video?.id
      const status = payload.video?.status
      if (videoId && status) {
        // Map TikTok video statuses to our post statuses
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

    // ── Unhandled events — log only ─────────────────────────────────────────
    default:
      console.log("[TikTok webhook] unhandled event:", eventType, JSON.stringify(payload))
      break
  }
}
