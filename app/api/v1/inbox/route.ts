import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters"
import type { Comment, Message, Platform } from "@/types/social"

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const accounts = await query<{
    account_id: string
    platform: string
    access_token: string
    page_id: string | null
  }>(
    "SELECT account_id, platform, access_token, page_id FROM social_accounts WHERE user_id = $1 AND connection_status = 'connected'",
    [payload.sub]
  )

  const publishedPosts = await query<{ account_id: string; external_id: string }>(
    `SELECT UNNEST(account_ids) AS account_id, external_id
     FROM posts
     WHERE user_id = $1 AND status = 'published' AND external_id IS NOT NULL
     ORDER BY published_at DESC
     LIMIT 50`,
    [payload.sub]
  )

  const postIdsByAccount: Record<string, string[]> = {}
  for (const post of publishedPosts) {
    if (!postIdsByAccount[post.account_id]) postIdsByAccount[post.account_id] = []
    postIdsByAccount[post.account_id].push(post.external_id)
  }

  const allComments: Comment[] = []
  const allMessages: Message[] = []

  await Promise.all(
    accounts.map(async (account) => {
      try {
        const adapter = AdapterFactory.getAdapter(
          account.platform as Platform,
          account.access_token,
          account.account_id,
          account.page_id ?? undefined
        )

        const dbPostIds = postIdsByAccount[account.account_id] || []

        if (account.platform === "instagram") {
          const igAdapter = adapter as import("@/services/api/adapters/instagramAdapter").InstagramAdapter
          const [comments, messages] = await Promise.all([
            igAdapter.fetchAllComments(dbPostIds).catch(() => [] as Comment[]),
            igAdapter.fetchMessages().catch(() => [] as Message[]),
          ])
          allComments.push(...comments)
          allMessages.push(...messages)
        } else {
          const commentResults = await Promise.all(
            dbPostIds.map((postId) =>
              adapter.fetchComments(postId)
                .then((cs) => cs.map((c) => ({ ...c, accountId: account.account_id })))
                .catch(() => [] as Comment[])
            )
          )
          for (const batch of commentResults) allComments.push(...batch)

          const messages = await adapter.fetchMessages()
            .then((ms) => ms.map((m) => ({ ...m, accountId: account.account_id })))
            .catch(() => [] as Message[])
          allMessages.push(...messages)
        }
      } catch {
      }
    })
  )

  allComments.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  allMessages.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

  return NextResponse.json({ comments: allComments, messages: allMessages })
}
