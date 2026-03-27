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
  const accountId = searchParams.get('accountId')
  const postId = searchParams.get('postId')
  
  if (!accountId) {
    return NextResponse.json({ error: "accountId is required" }, { status: 400 })
  }

  try {
    // Get Facebook account details
    const accounts = await query<{
      account_id: string
      platform: string
      access_token: string
      page_id: string | null
    }>(
      `SELECT account_id, platform, access_token, page_id 
       FROM social_accounts 
       WHERE user_id = $1 AND account_id = $2 AND platform = 'facebook' AND connection_status = 'connected'`,
      [payload.sub, accountId]
    )

    if (accounts.length === 0) {
      return NextResponse.json({ error: "Facebook account not found" }, { status: 404 })
    }

    const account = accounts[0]
    
    const adapter = AdapterFactory.getAdapter(
      'facebook',
      account.access_token,
      account.account_id,
      account.page_id ?? undefined
    )

    let comments: Comment[] = []

    if (postId) {
      // Get comments for specific post
      comments = await adapter.fetchComments(postId)
    } else {
      // Get comments from all recent posts
      const publishedPosts = await query<{ 
        external_id: string; 
        content: string;
        id: string;
      }>(
        `SELECT DISTINCT external_id, content, id
         FROM posts
         WHERE user_id = $1 AND $2 = ANY(account_ids) AND status = 'published' AND external_id IS NOT NULL
         ORDER BY created_at DESC
         LIMIT 20`,
        [payload.sub, accountId]
      )

      const postComments = await Promise.all(
        publishedPosts.map(async (post) => {
          try {
            const postComments = await adapter.fetchComments(post.external_id)
            return postComments.map(comment => ({
              ...comment,
              postContent: post.content,
              postDbId: post.id
            }))
           } catch (error) {
             return []
          }
        })
      )

      comments = postComments.flat()
    }

    // Sort comments by timestamp (newest first)
    comments.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

    // Calculate stats
    const stats = {
      total: comments.length,
      unread: comments.filter(c => !c.isRead).length,
      hidden: comments.filter(c => (c as any).isHidden).length,
      withReplies: comments.filter(c => (c as any).replies && (c as any).replies.length > 0).length
    }

    return NextResponse.json({
      comments,
      stats,
      account: {
        id: account.account_id,
        platform: account.platform
      }
    })

   } catch (error) {
     return NextResponse.json({
       error: error instanceof Error ? error.message : 'Failed to fetch Facebook comments'
     }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  try {
    const body = await request.json()
    const { accountId, commentId, content } = body

    if (!accountId || !commentId || !content) {
      return NextResponse.json({ 
        error: "accountId, commentId, and content are required" 
      }, { status: 400 })
    }

    // Get account details
    const accounts = await query<{
      account_id: string
      platform: string
      access_token: string
      page_id: string | null
    }>(
      `SELECT account_id, platform, access_token, page_id 
       FROM social_accounts 
       WHERE user_id = $1 AND account_id = $2 AND platform = 'facebook' AND connection_status = 'connected'`,
      [payload.sub, accountId]
    )

    if (accounts.length === 0) {
      return NextResponse.json({ error: "Facebook account not found" }, { status: 404 })
    }

    const account = accounts[0]
    
    const adapter = AdapterFactory.getAdapter(
      'facebook',
      account.access_token,
      account.account_id,
      account.page_id ?? undefined
    )

    // Reply to comment
    await adapter.replyToComment(commentId, content)

    return NextResponse.json({ 
      success: true,
      message: "Reply sent successfully"
    })

   } catch (error) {
     return NextResponse.json({
       error: error instanceof Error ? error.message : 'Failed to reply to comment'
     }, { status: 500 })
  }
}