/**
 * POST /api/v1/storage/upload
 *
 * Upload a file to Azure Blob Storage under the authenticated user's path:
 *   storage/{userFullName}/{platform}/{filename}
 *
 * Request: multipart/form-data
 *   - file     (File)    — the file to upload
 *   - platform (string)  — e.g. "facebook", "instagram", "tiktok"
 *
 * Headers (required):
 *   - Cookie: auth_token=<jwt>
 *   - X-Storage-Key: sk_<key>   (or ?storageKey=sk_<key> query param)
 *
 * Response 200:
 *   {
 *     url:      "/api/v1/storage/storage/ram_hari/facebook/photo.jpg",
 *     blobPath: "storage/ram_hari/facebook/photo.jpg",
 *     filename: "photo.jpg",
 *     size:     102400,
 *     mimeType: "image/jpeg",
 *     platform: "facebook"
 *   }
 *
 * Security:
 *   Full 3-step auth (JWT latest-token + storage key + path ownership)
 *   is enforced before any byte is written to Azure.
 */

import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { queryOne } from "@/lib/db"
import {
  uploadToAzure,
  buildBlobPath,
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  sanitiseSegment,
} from "@/services/storage/azure"
import {
  ensureStorageKey,
  persistUserToken,
} from "@/lib/storage-auth"

const ALLOWED_PLATFORMS = ["facebook", "instagram", "tiktok", "whatsapp", "general"]

export async function POST(request: NextRequest): Promise<NextResponse> {
  // ── Step 1: JWT + latest-token check ─────────────────────────────────
  const rawToken = getTokenFromRequest(request)
  if (!rawToken) {
    return NextResponse.json({ message: "Authentication required" }, { status: 401 })
  }

  const jwtPayload = await verifyToken(rawToken)
  if (!jwtPayload) {
    return NextResponse.json({ message: "Invalid or expired token" }, { status: 401 })
  }

  const latestToken = await queryOne<{ token: string }>(
    "SELECT token FROM user_tokens WHERE user_id = $1",
    [jwtPayload.sub]
  )
  if (!latestToken || latestToken.token !== rawToken) {
    return NextResponse.json(
      { message: "Token has been superseded. Please log in again." },
      { status: 401 }
    )
  }

  // ── Step 2: Storage key check ─────────────────────────────────────────
  const storageKey =
    request.headers.get("x-storage-key") ||
    new URL(request.url).searchParams.get("storageKey")

  if (!storageKey) {
    return NextResponse.json(
      { message: "Missing storage key (X-Storage-Key header or storageKey query param)" },
      { status: 403 }
    )
  }

  const keyRecord = await queryOne<{ user_id: string }>(
    "SELECT user_id FROM storage_keys WHERE key = $1",
    [storageKey]
  )
  if (!keyRecord || keyRecord.user_id !== jwtPayload.sub) {
    return NextResponse.json({ message: "Invalid storage key" }, { status: 403 })
  }

  // ── Parse form data ────────────────────────────────────────────────────
  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ message: "Invalid form data" }, { status: 400 })
  }

  const file = formData.get("file") as File | null
  const platform = (formData.get("platform") as string | null)?.toLowerCase() || "general"

  if (!file) {
    return NextResponse.json({ message: "No file provided" }, { status: 400 })
  }

  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    return NextResponse.json(
      { message: `File type not allowed. Allowed: ${ALLOWED_MIME_TYPES.join(", ")}` },
      { status: 400 }
    )
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json(
      { message: "File exceeds 50 MB size limit" },
      { status: 400 }
    )
  }

  if (!ALLOWED_PLATFORMS.includes(platform)) {
    return NextResponse.json(
      { message: `Invalid platform. Allowed: ${ALLOWED_PLATFORMS.join(", ")}` },
      { status: 400 }
    )
  }

  // ── Step 3: Path ownership is implicit — the path is always built from
  //    the authenticated user's own name. No external path is accepted.
  const blobPath = buildBlobPath(jwtPayload.name, platform, file.name)

  // ── Upload to Azure ────────────────────────────────────────────────────
  try {
    const buffer = Buffer.from(await file.arrayBuffer())
    const result = await uploadToAzure(buffer, file.type, blobPath)

    return NextResponse.json({
      url: result.url,
      blobPath: result.blobPath,
      filename: file.name,
      size: result.size,
      mimeType: result.mimeType,
      platform,
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Upload failed"

    if (msg.includes("AZURE_STORAGE_CONNECTION_STRING is not set")) {
      return NextResponse.json(
        {
          message:
            "Azure Storage is not configured. " +
            "Set AZURE_STORAGE_CONNECTION_STRING in your .env file.",
        },
        { status: 503 }
      )
    }

    console.error("[storage/upload] Azure upload error:", err)
    return NextResponse.json({ message: msg }, { status: 500 })
  }
}

// ── Helper endpoint: GET /api/v1/storage/upload → return user's storage key
// (auto-creates one if it doesn't exist yet)
export async function GET(request: NextRequest): Promise<NextResponse> {
  const rawToken = getTokenFromRequest(request)
  if (!rawToken) {
    return NextResponse.json({ message: "Authentication required" }, { status: 401 })
  }

  const jwtPayload = await verifyToken(rawToken)
  if (!jwtPayload) {
    return NextResponse.json({ message: "Invalid or expired token" }, { status: 401 })
  }

  const latestToken = await queryOne<{ token: string }>(
    "SELECT token FROM user_tokens WHERE user_id = $1",
    [jwtPayload.sub]
  )
  if (!latestToken || latestToken.token !== rawToken) {
    return NextResponse.json(
      { message: "Token has been superseded. Please log in again." },
      { status: 401 }
    )
  }

  // Auto-provision a storage key if the user doesn't have one yet
  const key = await ensureStorageKey(jwtPayload.sub)

  return NextResponse.json({
    storageKey: key,
    pathPrefix: `storage/${sanitiseSegment(jwtPayload.name)}/`,
  })
}
