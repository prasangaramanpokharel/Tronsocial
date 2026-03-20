import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { 
  generateSignedUrl, 
  validateUserAccess,
  getOptimizedUrl 
} from "@/services/storage/cloudinary"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ cloudinaryId: string }> }
) {
  try {
    // Authenticate user
    const token = getTokenFromRequest(request)
    const payload = token ? await verifyToken(token) : null
    if (!payload) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
    }

    const { cloudinaryId } = await params
    const decodedId = decodeURIComponent(cloudinaryId)

    // Validate user can access this resource
    // Special case: payment QR codes (uploaded by admin) should be accessible to all authenticated users
    const isPaymentQR = decodedId.includes('/admin/') && decodedId.includes('/payment')
    
    if (!isPaymentQR && !validateUserAccess(payload.sub, decodedId)) {
      return NextResponse.json({ 
        message: "Access denied: You don't have permission to access this resource" 
      }, { status: 403 })
    }

    // Get query parameters for image optimization
    const { searchParams } = new URL(request.url)
    const width = searchParams.get('width') ? parseInt(searchParams.get('width')!) : undefined
    const height = searchParams.get('height') ? parseInt(searchParams.get('height')!) : undefined
    const quality = searchParams.get('quality') || 'auto:good'
    const format = searchParams.get('format') || 'auto'
    const download = searchParams.get('download') === 'true'
    const json = searchParams.get('json') === 'true'

    if (download && !json) {
      // Generate signed download URL and redirect
      const signedUrl = generateSignedUrl(decodedId, payload.sub, 60) // 1 hour expiry
      return NextResponse.redirect(signedUrl)
    } else if (download && json) {
      // Generate signed download URL and return as JSON
      const signedUrl = generateSignedUrl(decodedId, payload.sub, 60) // 1 hour expiry
      return NextResponse.json({
        success: true,
        cloudinaryId: decodedId,
        url: signedUrl,
        type: 'signed',
        expiresIn: 3600
      })
    } else {
      // Generate optimized URL for display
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
        parameters: {
          width,
          height,
          quality,
          format
        }
      })
    }
  } catch (error) {
    console.error('Secure media access error:', error)
    return NextResponse.json(
      { 
        message: error instanceof Error ? error.message : "Failed to access media",
        error: process.env.NODE_ENV === 'development' ? error : undefined
      },
      { status: 500 }
    )
  }
}