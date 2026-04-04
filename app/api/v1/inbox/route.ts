import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters"
import type { Comment, Platform } from "@/types/social"
import { config } from "@/lib/config"

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const accountId = searchParams.get("account_id") || null

  const accounts = await query<{
    account_id: string
    platform: string
    access_token: string
    page_id: string | null
  }>(
    `SELECT account_id, platform, access_token, page_id FROM social_accounts 
     WHERE user_id = $1 AND connection_status = 'connected'
     ${accountId ? `AND account_id = $2` : ""}`,
    accountId ? [payload.sub, accountId] : [payload.sub]
  )

  const publishedPosts = await query<{ 
    account_id: string; 
    external_id: string; 
    content: string;
    id: string;
  }>(
    `SELECT DISTINCT UNNEST(account_ids) AS account_id, external_id, content, id
     FROM posts
     WHERE user_id = $1 AND status = 'published' AND external_id IS NOT NULL
     ORDER BY external_id
     LIMIT 50`,
    [payload.sub]
  )

  const postIdsByAccount: Record<string, string[]> = {}
  const postContentMap: Record<string, { content: string; id: string }> = {}
  
  for (const post of publishedPosts) {
    if (!postIdsByAccount[post.account_id]) postIdsByAccount[post.account_id] = []
    postIdsByAccount[post.account_id].push(post.external_id)
    postContentMap[post.external_id] = { content: post.content, id: post.id }
  }

  const allComments: Comment[] = []
  let debugInfo = {
    accountsProcessed: 0,
    instagramAccountsProcessed: 0,
    totalPostsChecked: 0,
    errors: [] as string[]
  }

  await Promise.all(
    accounts.map(async (account) => {
      try {
        debugInfo.accountsProcessed++
        
        const adapter = AdapterFactory.getAdapter(
          account.platform as Platform,
          account.access_token,
          account.account_id,
          account.page_id ?? undefined
        )

        const dbPostIds = postIdsByAccount[account.account_id] || []

        if (account.platform === "instagram") {
          debugInfo.instagramAccountsProcessed++
          const igAdapter = adapter as import("@/services/api/adapters/instagramAdapter").InstagramAdapter
          
          try {
            const comments = await igAdapter.fetchAllComments(dbPostIds)
            debugInfo.totalPostsChecked += dbPostIds.length
            
            // Add post content to comments
            const enrichedComments = comments.map(comment => {
              const postInfo = postContentMap[comment.postId]
              return {
                ...comment,
                postContent: postInfo?.content || '',
                postDbId: postInfo?.id || null
              }
            })
            allComments.push(...enrichedComments)
          } catch (error) {
            const errorMsg = error instanceof Error ? error.message : 'Unknown error'
            debugInfo.errors.push(`Instagram account ${account.account_id}: ${errorMsg}`)
          }
        } else {
          const commentResults = await Promise.all(
            dbPostIds.map((postId) =>
              adapter.fetchComments(postId)
                .then((cs) => cs.map((c) => ({ 
                  ...c, 
                  accountId: account.account_id,
                  postContent: postContentMap[c.postId]?.content || '',
                  postDbId: postContentMap[c.postId]?.id || null
                })))
                .catch(() => [] as Comment[])
            )
          )
          debugInfo.totalPostsChecked += dbPostIds.length
          for (const batch of commentResults) allComments.push(...batch)
        }
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error'
        debugInfo.errors.push(`Account ${account.account_id}: ${errorMsg}`)
      }
    })
  )

  allComments.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

  return NextResponse.json({ 
    comments: allComments,
    debug: !config.app.isProduction ? debugInfo : undefined
  })
}
