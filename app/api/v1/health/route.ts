import { NextRequest, NextResponse } from "next/server"

/**
 * Health check endpoint for QStash and system monitoring
 */
export async function GET(req: NextRequest) {
  return NextResponse.json({
    ok: true,
    status: "healthy",
    timestamp: new Date().toISOString(),
    service: "social-media-manager",
    qstash: true
  })
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))
    
    return NextResponse.json({
      ok: true,
      status: "healthy",
      timestamp: new Date().toISOString(),
      service: "social-media-manager",
      qstash: true,
      test: body.test || false,
      source: body.source || "unknown"
    })
  } catch (error) {
    return NextResponse.json({
      ok: false,
      status: "error",
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : "Unknown error"
    }, { status: 500 })
  }
}