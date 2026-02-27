/**
 * GET  /api/v1/storage/storage/{userFullName}/{platform}/{filename}
 * DELETE /api/v1/storage/storage/{userFullName}/{platform}/{filename}
 *
 * Serves (or deletes) a blob from Azure after full 3-step auth:
 *   1. JWT validity + latest-token check
 *   2. Storage key ownership (X-Storage-Key header or ?storageKey=)
 *   3. Path name segment must match the authenticated user's own name
 *
 * This means NOBODY — not even an admin — can access another user's files.
 * The blob path encodes the owner's name, and step 3 enforces it.
 */

import { NextRequest, NextResponse } from "next/server"
import { verifyStorageAccess } from "@/lib/storage-auth"
import { downloadFromAzure, deleteFromAzure } from "@/services/storage/azure"
import { Readable } from "stream"

// Next.js passes dynamic segments as { params: { path: string[] } }
interface RouteContext {
  params: Promise<{ path: string[] }>
}

// Reconstruct blob path from route segments
function buildBlobPathFromSegments(segments: string[]): string {
  return segments.join("/")
}

// ── GET: serve the file ──────────────────────────────────────────────────────
export async function GET(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  const { path: segments } = await context.params
  const blobPath = buildBlobPathFromSegments(segments)

  const auth = await verifyStorageAccess(request, blobPath)
  if (!auth.ok) {
    return NextResponse.json({ message: auth.message }, { status: auth.status })
  }

  try {
    const { stream, contentType, contentLength } = await downloadFromAzure(blobPath)

    // Convert Node.js Readable to Web ReadableStream for Next.js Response
    const webStream = Readable.toWeb(stream as Readable) as ReadableStream

    return new NextResponse(webStream, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Length": String(contentLength),
        // Prevent caching of private media
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error"

    if (msg === "BLOB_NOT_FOUND") {
      return NextResponse.json({ message: "File not found" }, { status: 404 })
    }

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

    console.error("[storage/[...path]] Download error:", err)
    return NextResponse.json({ message: "Failed to retrieve file" }, { status: 500 })
  }
}

// ── DELETE: remove the file ──────────────────────────────────────────────────
export async function DELETE(
  request: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  const { path: segments } = await context.params
  const blobPath = buildBlobPathFromSegments(segments)

  const auth = await verifyStorageAccess(request, blobPath)
  if (!auth.ok) {
    return NextResponse.json({ message: auth.message }, { status: auth.status })
  }

  try {
    await deleteFromAzure(blobPath)
    return NextResponse.json({ message: "File deleted successfully" })
  } catch (err) {
    console.error("[storage/[...path]] Delete error:", err)
    return NextResponse.json({ message: "Failed to delete file" }, { status: 500 })
  }
}
