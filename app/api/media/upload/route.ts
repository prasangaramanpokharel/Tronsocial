import { NextResponse } from "next/server"

/**
 * @deprecated This endpoint has been replaced by the authenticated Azure Blob Storage upload.
 * Use POST /api/v1/storage/upload instead.
 *
 * This endpoint no longer accepts uploads. It returns 410 Gone.
 */
export async function POST() {
  return NextResponse.json(
    {
      message:
        "This endpoint has been removed. Use POST /api/v1/storage/upload with a valid auth_token cookie and X-Storage-Key header.",
    },
    { status: 410 }
  )
}
