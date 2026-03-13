import { randomBytes } from "crypto"
import { NextRequest, NextResponse } from "next/server"
import { verifyToken } from "@/lib/auth"
import { queryOne, query } from "@/lib/db"
import { extractUserIdFromPath } from "@/services/storage/azure"

export interface StorageAuthResult {
  ok: true
  userId: string
}

export interface StorageAuthError {
  ok: false
  status: number
  message: string
}

export type StorageAuthOutcome = StorageAuthResult | StorageAuthError

function getTokenFromRequest(request: NextRequest): string | null {
  const cookieHeader = request.headers.get("cookie")
  if (!cookieHeader) return null
  const match = cookieHeader.match(/(?:^|;\s*)auth_token=([^;]+)/)
  return match ? match[1] : null
}

function getStorageKey(request: NextRequest): string | null {
  return (
    request.headers.get("x-storage-key") ||
    new URL(request.url).searchParams.get("storageKey") ||
    null
  )
}

export async function verifyStorageAccess(
  request: NextRequest,
  blobPath: string
): Promise<StorageAuthOutcome> {
  const rawToken = getTokenFromRequest(request)
  if (!rawToken) {
    return { ok: false, status: 401, message: "Authentication required" }
  }

  const jwtPayload = await verifyToken(rawToken)
  if (!jwtPayload) {
    return { ok: false, status: 401, message: "Invalid or expired token" }
  }

  const latestToken = await queryOne<{ token: string }>(
    "SELECT token FROM user_tokens WHERE user_id = $1",
    [jwtPayload.sub]
  )

  if (!latestToken || latestToken.token !== rawToken) {
    return {
      ok: false,
      status: 401,
      message: "Token has been superseded. Please log in again.",
    }
  }

  const storageKey = getStorageKey(request)
  if (!storageKey) {
    return {
      ok: false,
      status: 403,
      message: "Missing storage key (X-Storage-Key header or storageKey query param)",
    }
  }

  const keyRecord = await queryOne<{ user_id: string }>(
    "SELECT user_id FROM storage_keys WHERE key = $1",
    [storageKey]
  )

  if (!keyRecord) {
    return { ok: false, status: 403, message: "Invalid storage key" }
  }

  if (keyRecord.user_id !== jwtPayload.sub) {
    return {
      ok: false,
      status: 403,
      message: "Storage key does not belong to the authenticated user",
    }
  }

  const pathUserId = extractUserIdFromPath(blobPath)
  if (!pathUserId) {
    return { ok: false, status: 400, message: "Invalid storage path format" }
  }

  if (pathUserId !== jwtPayload.sub) {
    return {
      ok: false,
      status: 403,
      message: "Access denied: path does not belong to you",
    }
  }

  return { ok: true, userId: jwtPayload.sub }
}

export async function ensureStorageKey(userId: string): Promise<string> {
  const existing = await queryOne<{ key: string }>(
    "SELECT key FROM storage_keys WHERE user_id = $1",
    [userId]
  )
  if (existing) return existing.key

  const key = "sk_" + randomBytes(30).toString("hex")

  await query(
    "INSERT INTO storage_keys (user_id, key) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING",
    [userId, key]
  )

  const stored = await queryOne<{ key: string }>(
    "SELECT key FROM storage_keys WHERE user_id = $1",
    [userId]
  )
  if (!stored) throw new Error("Failed to persist storage key")
  return stored.key
}

export async function persistUserToken(
  userId: string,
  token: string
): Promise<void> {
  await query(
    `INSERT INTO user_tokens (user_id, token, started_at)
     VALUES ($1, $2, NOW())
     ON CONFLICT (user_id) DO UPDATE SET token = EXCLUDED.token, started_at = NOW()`,
    [userId, token]
  )
}
