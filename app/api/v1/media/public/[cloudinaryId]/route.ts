import { NextRequest, NextResponse } from "next/server"
import { 
  generateSignedUrl, 
  validateCloudinaryId,
  getOptimizedUrl 
} from "@/services/storage/cloudinary"

const RATE_LIMIT_MAP = new Map<string, { count: number; resetTime: number }>()
const MAX_REQUESTS_PER_HOUR = 100
const RATE_LIMIT_WINDOW = 60 * 60 * 1000 // 1 hour

function getRateLimitKey(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')
  const ip = forwarded ? forwarded.split(',')[0] : 
    request.headers.get('x-real-ip') || 'unknown'
  return ip
}

function checkRateLimit(key: string): boolean {
  const now = Date.now()
  const record = RATE_LIMIT_MAP.get(key)
  
  if (!record || now > record.resetTime) {
    RATE_LIMIT_MAP.set(key, { count: 1, resetTime: now + RATE_LIMIT_WINDOW })
    return true
  }
  
  if (record.count >= MAX_REQUESTS_PER_HOUR) {
    return false
  }
  
  record.count++
  return true
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ cloudinaryId: string }> }
) {
  try {
    const rateLimitKey = getRateLimitKey(request)
    if (!checkRateLimit(rateLimitKey)) {
      return NextResponse.json({ 
        message: "Rate limit exceeded. Please try again later." 
      }, { status: 429 })
    }

    const { cloudinaryId } = await params
    const decodedId = decodeURIComponent(cloudinaryId)

    if (!validateCloudinaryId(decodedId)) {
      return NextResponse.json({ 
        message: "Invalid media identifier" 
      }, { status: 400 })
    }

    const { searchParams } = new URL(request.url)
    const width = searchParams.get('width') ? parseInt(searchParams.get('width')!) : undefined
    const height = searchParams.get('height') ? parseInt(searchParams.get('height')!) : undefined
    const quality = searchParams.get('quality') || 'auto:good'
    const format = searchParams.get('format') || 'auto'
    const redirect = searchParams.get('redirect') !== 'false'

    if (redirect) {
      const optimizedUrl = getOptimizedUrl(decodedId, {
        width,
        height,
        quality,
        format
      })
      
      return NextResponse.redirect(optimizedUrl)
    } else {
      const optimizedUrl = getOptimizedUrl(decodedId, {
        width,
        height,
        quality,
        format
      })
      
      return NextResponse.json({
        success: true,
        cloudinaryId: decodedId,
        url: optimizedUrl,
        optimized: true,
        parameters: { width, height, quality, format }
      })
    }
  } catch (error) {
    console.error('Public media access error:', error)
    return NextResponse.json(
      { 
        message: error instanceof Error ? error.message : "Failed to access media"
      },
      { status: 500 }
    )
  }
}