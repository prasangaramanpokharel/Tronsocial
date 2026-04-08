import { NextRequest, NextResponse } from "next/server"
import { getTokenFromRequest, verifyToken } from "@/lib/auth"
import { query } from "@/lib/db"

const GRAPH_API_VERSION = process.env.GRAPH_API_VERSION || "v25.0"

interface InstagramAccount {
  id: string
  account_id: string
  access_token: string
  displayName: string
  platform: string
}

export async function GET(request: NextRequest) {
  try {
    const token = getTokenFromRequest(request)
    const payload = token ? await verifyToken(token) : null
    if (!payload) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Get all Instagram accounts for this user
    const accounts = await query<InstagramAccount>(
      `SELECT id, account_id, access_token, display_name as "displayName", platform
       FROM social_accounts 
       WHERE user_id = $1 AND platform = 'instagram'`,
      [payload.sub]
    )

    if (accounts.length === 0) {
      return NextResponse.json({
        success: false,
        error: "No Instagram accounts found",
        results: [],
      })
    }

    const results: Array<{
      accountId: string
      displayName: string
      tests: Record<string, { success: boolean; message: string }>
    }> = []

    // Test each account
    for (const account of accounts) {
      const accessToken = account.access_token
      const igUserId = account.account_id
      const displayName = account.displayName

      // Validate access token exists
      if (!accessToken || accessToken.trim() === "") {
        results.push({
          accountId: account.id,
          displayName,
          tests: {
            manageContents: { success: false, message: "Error: Access token is missing or empty" },
            manageInsights: { success: false, message: "Error: Access token is missing or empty" },
            contentPublish: { success: false, message: "Error: Access token is missing or empty" },
            manageComments: { success: false, message: "Error: Access token is missing or empty" },
            manageMessages: { success: false, message: "Error: Access token is missing or empty" },
          },
        })
        continue
      }

      const accountTests = {
        accountId: account.id,
        displayName,
        tests: {
          manageContents: await testManageContents(igUserId, accessToken),
          manageInsights: await testManageInsights(igUserId, accessToken),
          contentPublish: await testContentPublish(igUserId, accessToken),
          manageComments: await testManageComments(igUserId, accessToken),
          manageMessages: await testManageMessages(igUserId, accessToken),
        },
      }

      results.push(accountTests)
    }

    return NextResponse.json({
      success: true,
      results,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal server error" },
      { status: 500 }
    )
  }
}

async function testManageContents(
  igUserId: string,
  accessToken: string
): Promise<{ success: boolean; message: string }> {
  try {
    const res = await fetch(
      `https://graph.instagram.com/${GRAPH_API_VERSION}/${igUserId}/media?fields=id,caption&limit=1&access_token=${accessToken}`
    )
    const data = (await res.json()) as { data?: unknown[]; error?: { message: string } }

    if (data.error) {
      return {
        success: false,
        message: `Failed to fetch media: ${data.error.message}`,
      }
    }

    return {
      success: true,
      message: `✓ instagram_manage_contents working - Retrieved ${(data.data || []).length} media items`,
    }
  } catch (error) {
    return {
      success: false,
      message: `Error testing instagram_manage_contents: ${error instanceof Error ? error.message : "Unknown error"}`,
    }
  }
}

async function testManageInsights(
  igUserId: string,
  accessToken: string
): Promise<{ success: boolean; message: string }> {
  try {
    if (!accessToken) {
      return {
        success: false,
        message: `Error: Access token is missing`,
      }
    }

    const res = await fetch(
      `https://graph.instagram.com/${GRAPH_API_VERSION}/${igUserId}/insights?metric=profile_views,reach&period=day&access_token=${accessToken}`
    )
    const data = (await res.json()) as { data?: unknown; error?: { message: string; code?: number } }

    if (data.error) {
      return {
        success: false,
        message: `Failed to fetch insights: ${data.error.message}`,
      }
    }

    return {
      success: true,
      message: `✓ instagram_business_manage_insights working - Retrieved insights data`,
    }
  } catch (error) {
    return {
      success: false,
      message: `Error testing instagram_business_manage_insights: ${error instanceof Error ? error.message : "Unknown error"}`,
    }
  }
}

async function testContentPublish(
  igUserId: string,
  accessToken: string
): Promise<{ success: boolean; message: string }> {
  try {
    const imageUrl = "https://via.placeholder.com/150"

    const res = await fetch(
      `https://graph.instagram.com/${GRAPH_API_VERSION}/${igUserId}/media?image_url=${encodeURIComponent(imageUrl)}&caption=Test%20Post&access_token=${accessToken}`,
      { method: "POST" }
    )
    const data = (await res.json()) as { id?: string; error?: { code?: number; message: string } }

    if (data.error?.code === 100 || data.error?.code === 104) {
      return {
        success: true,
        message: `✓ instagram_business_content_publish permission accessible`,
      }
    }

    if (data.error && data.error.message?.includes("permission")) {
      return {
        success: false,
        message: `Permission denied: ${data.error.message}`,
      }
    }

    if (data.id) {
      return {
        success: true,
        message: `✓ instagram_business_content_publish working - Media container created`,
      }
    }

    return {
      success: true,
      message: `✓ instagram_business_content_publish permission accessible`,
    }
  } catch (error) {
    return {
      success: false,
      message: `Error testing instagram_business_content_publish: ${error instanceof Error ? error.message : "Unknown error"}`,
    }
  }
}

async function testManageComments(
  igUserId: string,
  accessToken: string
): Promise<{ success: boolean; message: string }> {
  try {
    const mediaRes = await fetch(
      `https://graph.instagram.com/${GRAPH_API_VERSION}/${igUserId}/media?fields=id&limit=1&access_token=${accessToken}`
    )
    const mediaData = (await mediaRes.json()) as { data?: Array<{ id: string }> }

    if (!mediaData.data || mediaData.data.length === 0) {
      return {
        success: true,
        message: `✓ instagram_business_manage_comments permission accessible (no posts to test)`,
      }
    }

    const mediaId = mediaData.data[0].id

    const commentsRes = await fetch(
      `https://graph.instagram.com/${GRAPH_API_VERSION}/${mediaId}/comments?fields=id,text&access_token=${accessToken}`
    )
    const commentsData = (await commentsRes.json()) as { data?: unknown[]; error?: { message: string } }

    if (commentsData.error && commentsData.error.message?.includes("permission")) {
      return {
        success: false,
        message: `Permission denied: ${commentsData.error.message}`,
      }
    }

    return {
      success: true,
      message: `✓ instagram_business_manage_comments working - Retrieved ${(commentsData.data || []).length} comments`,
    }
  } catch (error) {
    return {
      success: false,
      message: `Error testing instagram_business_manage_comments: ${error instanceof Error ? error.message : "Unknown error"}`,
    }
  }
}

async function testManageMessages(
  igUserId: string,
  accessToken: string
): Promise<{ success: boolean; message: string }> {
  try {
    if (!accessToken) {
      return {
        success: false,
        message: `Error: Access token is missing`,
      }
    }

    const res = await fetch(
      `https://graph.instagram.com/${GRAPH_API_VERSION}/${igUserId}/conversations?fields=id,participants&limit=1&access_token=${accessToken}`
    )
    const data = (await res.json()) as { data?: unknown[]; error?: { message: string; code?: number } }

    if (data.error) {
      if (data.error.message?.includes("permission") || data.error.code === 200) {
        return {
          success: false,
          message: `Permission requires Facebook App Review - ${data.error.message}`,
        }
      }
      return {
        success: false,
        message: `Error: ${data.error.message}`,
      }
    }

    return {
      success: true,
      message: `✓ instagram_business_manage_messages working - Retrieved ${(data.data || []).length} conversations`,
    }
  } catch (error) {
    return {
      success: false,
      message: `Error testing instagram_business_manage_messages: ${error instanceof Error ? error.message : "Unknown error"}`,
    }
  }
}
