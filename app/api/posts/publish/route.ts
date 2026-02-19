import { NextRequest, NextResponse } from "next/server"
import { PostData, PostResponse } from "@/types/social"
import { AdapterFactory } from "@/services/api/adapters"

/**
 * Publish or schedule a post to multiple accounts
 * POST /api/posts/publish
 */
export async function POST(request: NextRequest) {
  try {
    const postData: PostData = await request.json()

    // Validate required fields
    if (!postData.accountIds || postData.accountIds.length === 0) {
      return NextResponse.json(
        { message: "At least one account must be selected" },
        { status: 400 }
      )
    }

    if (!postData.content) {
      return NextResponse.json(
        { message: "Post content is required" },
        { status: 400 }
      )
    }

    const results: PostResponse[] = []

    // In production, fetch accounts from database
    // const accounts = await db.socialAccounts.findMany({
    //   where: { accountId: { in: postData.accountIds } }
    // })

    // For demo, create mock accounts
    for (const accountId of postData.accountIds) {
      try {
        // Extract platform from accountId (format: platform_id)
        const platform = accountId.split("_")[0] as any
        
        // Get adapter - in production, use actual access token from DB
        const adapter = AdapterFactory.getAdapter(platform, "mock_token", accountId)

        // Publish post
        const response = await adapter.schedulePost({
          ...postData,
          platform,
        })

        results.push({
          ...response,
          accountId,
        })
      } catch (error) {
        results.push({
          id: `error_${accountId}`,
          platform: postData.platform,
          accountId,
          status: "failed",
          error: error instanceof Error ? error.message : "Unknown error",
        })
      }
    }

    // Check if all failed
    const allFailed = results.every(r => r.status === "failed")
    if (allFailed) {
      return NextResponse.json(
        { message: "All posts failed to publish", results },
        { status: 500 }
      )
    }

    return NextResponse.json(results)
  } catch (error) {
    console.error("Failed to publish post:", error)
    return NextResponse.json(
      {
        message: error instanceof Error ? error.message : "Failed to publish post",
      },
      { status: 500 }
    )
  }
}
