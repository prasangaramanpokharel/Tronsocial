/**
 * Storage Authentication — 3-step verification
 *
 * Step 1 — JWT check
 *   Verify the auth_token cookie is valid AND matches the latest token
 *   stored in user_tokens (i.e. not a stale token from a previous session).
 *
 * Step 2 — Storage key check
 *   Verify the X-Storage-Key header (or `storageKey` query param) exists
 *   in the storage_keys table and belongs to the authenticated user.
 *
 * Step 3 — Path ownership check
 *   Verify that the requested blob path's userFullName segment matches
 *   the requesting user's own name, so no user (including admins) can
 *   read another user's files.
 */

import { NextRequest } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { queryOne } from "@/lib/db"
import { extractNameFromPath, sanitiseSegment } from "@/services/storage/azure"

// Re-export helper so callers don't need to import azure.ts directly
export { sanitiseSegment }

export interface StorageAuthResult {
  ok: true
  userId: string
  userName: string
}

export interface StorageAuthError {
  ok: false
  status: number
  message: string
}

export type StorageAuthOutcome = StorageAuthResult | StorageAuthError

// ---------------------------------------------------------------------------
// Helper: get storage key from header or query param
// ---------------------------------------------------------------------------
function getStorageKey(request: NextRequest): string | null {
  return (
    request.headers.get("x-storage-key") ||
    new URL(request.url).searchParams.get("storageKey") ||
    null
  )
}

// ---------------------------------------------------------------------------
// Main 3-step verification
// ---------------------------------------------------------------------------
export async function verifyStorageAccess(
  request: NextRequest,
  blobPath: string
): Promise<StorageAuthOutcome> {
  // ── Step 1: JWT validity + latest-token check ──────────────────────────
  const rawToken = getTokenFromRequest(request)
  if (!rawToken) {
    return { ok: false, status: 401, message: "Authentication required" }
  }

  const jwtPayload = await verifyToken(rawToken)
  if (!jwtPayload) {
    return { ok: false, status: 401, message: "Invalid or expired token" }
  }

  // Ensure this is the *latest* issued token for this user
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

  // ── Step 2: Storage key ownership check ────────────────────────────────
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

  // ── Step 3: Path ownership check ───────────────────────────────────────
  // Extract the name segment from the blob path and compare (sanitised)
  // against the requesting user's own name from the JWT.
  const pathNameRaw = extractNameFromPath(blobPath)
  if (!pathNameRaw) {
    return { ok: false, status: 400, message: "Invalid storage path format" }
  }

  const pathNameSanitised = sanitiseSegment(pathNameRaw)
  const userNameSanitised = sanitiseSegment(jwtPayload.name)

  if (pathNameSanitised !== userNameSanitised) {
    return {
      ok: false,
      status: 403,
      message: "Access denied: path does not belong to you",
    }
  }

  return { ok: true, userId: jwtPayload.sub, userName: jwtPayload.name }
}

// ---------------------------------------------------------------------------
// Auto-provision: create a storage key for a new user if one doesn't exist
// ---------------------------------------------------------------------------
import { randomBytes } from "crypto"
import { query } from "@/lib/db"

export async function ensureStorageKey(userId: string): Promise<string> {
  const existing = await queryOne<{ key: string }>(
    "SELECT key FROM storage_keys WHERE user_id = $1",
    [userId]
  )
  if (existing) return existing.key

  // Generate a cryptographically random key: "sk_" + 30 hex bytes (63 chars total, fits VARCHAR(64))
  const key = "sk_" + randomBytes(30).toString("hex")

  await query(
    "INSERT INTO storage_keys (user_id, key) VALUES ($1, $2) ON CONFLICT (user_id) DO NOTHING",
    [userId, key]
  )

  return key
}

// ---------------------------------------------------------------------------
// Persist the latest JWT token to user_tokens (called after every login)
// ---------------------------------------------------------------------------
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
