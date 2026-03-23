import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"

const GRAPH_API_VERSION = "v18.0"
const GRAPH_API_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`

/**
 * Test endpoint for Instagram Business API calls
 * This endpoint makes the required API calls to satisfy Facebook's testing requirements for:
 * - instagram_business_content_publish
 * - instagram_business_manage_insights  
 * - instagram_business_manage_comments
 */
export async function POST(request: NextRequest) {
  // Authenticate user
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 })
  }

  try {
    const { accessToken, igUserId, testType } = await request.json()

    if (!accessToken || !igUserId) {
      return NextResponse.json({ 
        message: "Missing required parameters: accessToken and igUserId" 
      }, { status: 400 })
    }

    const results: any = {}

    // Test 1: instagram_business_content_publish
    if (!testType || testType === 'content_publish') {
      try {
        // Test media container creation (required for publishing)
        const mediaResponse = await fetch(
          `${GRAPH_API_BASE}/${igUserId}/media`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image_url: 'https://via.placeholder.com/400x400.png?text=Test+Image',
            caption: 'Test post for Facebook API review - instagram_business_content_publish permission test',
            access_token: accessToken
          })
        })
        
        const mediaData = await mediaResponse.json()
        results.content_publish = {
          status: mediaResponse.ok ? 'success' : 'error',
          response: mediaData,
          api_call: `POST /${igUserId}/media`,
          permission: 'instagram_business_content_publish'
        }
      } catch (error) {
        results.content_publish = {
          status: 'error',
          error: error instanceof Error ? error.message : 'Unknown error',
          permission: 'instagram_business_content_publish'
        }
      }
    }

    // Test 2: instagram_business_manage_insights
    if (!testType || testType === 'manage_insights') {
      try {
        // Test insights retrieval
        const insightsResponse = await fetch(
          `${GRAPH_API_BASE}/${igUserId}/insights?metric=impressions,reach,profile_views&period=day&access_token=${accessToken}`
        )
        
        const insightsData = await insightsResponse.json()
        results.manage_insights = {
          status: insightsResponse.ok ? 'success' : 'error',
          response: insightsData,
          api_call: `GET /${igUserId}/insights`,
          permission: 'instagram_business_manage_insights'
        }
      } catch (error) {
        results.manage_insights = {
          status: 'error',
          error: error instanceof Error ? error.message : 'Unknown error',
          permission: 'instagram_business_manage_insights'
        }
      }
    }

    // Test 3: instagram_business_manage_comments
    if (!testType || testType === 'manage_comments') {
      try {
        // First get recent media to find comments
        const mediaResponse = await fetch(
          `${GRAPH_API_BASE}/${igUserId}/media?fields=id,comments_count&limit=5&access_token=${accessToken}`
        )
        
        const mediaData = await mediaResponse.json()
        let commentsResult: any = { 
          api_call: `GET /${igUserId}/media`, 
          media_found: mediaData.data?.length || 0 
        }
        
        // If we have media, try to get comments
        if (mediaData.data && mediaData.data.length > 0) {
          const mediaId = mediaData.data[0].id
          const commentsResponse = await fetch(
            `${GRAPH_API_BASE}/${mediaId}/comments?access_token=${accessToken}`
          )
          const commentsData = await commentsResponse.json()
          commentsResult.comments_api_call = `GET /${mediaId}/comments`
          commentsResult.comments_response = commentsData
        }
        
        results.manage_comments = {
          status: 'success',
          response: commentsResult,
          api_call: `GET /${igUserId}/media and GET /{media-id}/comments`,
          permission: 'instagram_business_manage_comments'
        }
      } catch (error) {
        results.manage_comments = {
          status: 'error',
          error: error instanceof Error ? error.message : 'Unknown error',
          permission: 'instagram_business_manage_comments'
        }
      }
    }

    return NextResponse.json({
      message: "Instagram Business API tests completed",
      timestamp: new Date().toISOString(),
      userId: payload.sub,
      results,
      instructions: {
        purpose: "These API calls satisfy Facebook's testing requirements for App Review",
        permissions_tested: [
          "instagram_business_content_publish",
          "instagram_business_manage_insights", 
          "instagram_business_manage_comments"
        ],
        next_steps: [
          "1. Run these tests with valid Instagram Business account tokens",
          "2. Check Facebook Developer Console - API test calls should show as completed",
          "3. Submit for App Review once all '0 of 1 API call(s)' show as completed"
        ]
      }
    })

  } catch (error) {
    console.error('Instagram Business API test error:', error)
    return NextResponse.json(
      { 
        message: error instanceof Error ? error.message : "Failed to run API tests",
        error: process.env.NODE_ENV === 'development' ? error : undefined
      },
      { status: 500 }
    )
  }
}

/**
 * GET endpoint for testing instructions
 */
export async function GET(request: NextRequest) {
  return NextResponse.json({
    endpoint: "/api/v1/test/instagram-business",
    purpose: "Test Instagram Business API permissions for Facebook App Review",
    required_permissions: [
      "instagram_business_content_publish",
      "instagram_business_manage_insights", 
      "instagram_business_manage_comments"
    ],
    usage: {
      method: "POST",
      body: {
        accessToken: "Instagram Business account access token",
        igUserId: "Instagram Business account ID", 
        testType: "optional - 'content_publish', 'manage_insights', or 'manage_comments'"
      }
    },
    instructions: [
      "1. Connect an Instagram Business account to get access token",
      "2. POST to this endpoint with accessToken and igUserId",
      "3. API calls will be made to satisfy Facebook's testing requirements",
      "4. Check Facebook Developer Console for completed test calls",
      "5. Submit for App Review once requirements are met"
    ]
  })
}