import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { JWTPayload } from "@/types/auth"

/**
 * Validates the request has a valid JWT belonging to an admin or owner.
 * Returns the payload on success, or a 401/403 NextResponse on failure.
 */
export async function requireAdmin(
  request: NextRequest
): Promise<JWTPayload | NextResponse> {
  const token = getTokenFromRequest(request)
  if (!token) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  const payload = await verifyToken(token)
  if (!payload) {
    return NextResponse.json({ message: "Invalid or expired token" }, { status: 401 })
  }

  if (payload.role !== "admin" && payload.role !== "owner") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 })
  }

  return payload
}

export function isNextResponse(value: unknown): value is NextResponse {
  return value instanceof NextResponse
}
