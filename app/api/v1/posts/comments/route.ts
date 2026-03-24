import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters"
import type { Comment, Platform } from "@/types/social"

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const postId = searchParams.get('postId')
  
  if (!postId) {
    return NextResponse.json({ error: "postId is required" }, { status: 400 })
  }

  try {
    // Get post details from database
    const posts = await query<{
      id: string
      external_id: string
      content: string
      platform: string
      account_ids: string[]
      status: string
    }>(
      `SELECT id, external_id, content, platform, account_ids, status 
       FROM posts 
       WHERE user_id = $1 AND id = $2`,
      [payload.sub, postId]
    )

    if (posts.length === 0) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 })
    }

    const post = posts[0]
    
    if (post.status !== 'published' || !post.external_id) {
      return NextResponse.json({ 
        post: {
          id: post.id,
          content: post.content,
          platform: post.platform,
          status: post.status
        },
        comments: [],
        message: "Post is not published yet"
      })
    }

    // Get account details for this post
    const accounts = await query<{
      account_id: string
      platform: string
      access_token: string
      page_id: string | null
    }>(
      `SELECT account_id, platform, access_token, page_id 
       FROM social_accounts 
       WHERE user_id = $1 AND account_id = ANY($2) AND connection_status = 'connected'`,
      [payload.sub, post.account_ids]
    )

    const comments: Comment[] = []

    // Fetch comments from each account/platform
    for (const account of accounts) {
      try {
        const adapter = AdapterFactory.getAdapter(
          account.platform as Platform,
          account.access_token,
          account.account_id,
          account.page_id ?? undefined
        )

        const accountComments = await adapter.fetchComments(post.external_id)
        
        const enrichedComments = accountComments.map(comment => ({
          ...comment,
          accountId: account.account_id,
          postContent: post.content,
          postDbId: post.id
        }))

        comments.push(...enrichedComments)
      } catch (error) {
        console.error(`Error fetching comments for account ${account.account_id}:`, error)
      }
    }

    // Sort comments by timestamp (newest first)
    comments.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

    return NextResponse.json({
      post: {
        id: post.id,
        externalId: post.external_id,
        content: post.content,
        platform: post.platform,
        status: post.status,
        accounts: post.account_ids
      },
      comments,
      totalComments: comments.length
    })

  } catch (error) {
    console.error('Error fetching post comments:', error)
    return NextResponse.json({
      error: error instanceof Error ? error.message : 'Failed to fetch post comments'
    }, { status: 500 })
  }
}