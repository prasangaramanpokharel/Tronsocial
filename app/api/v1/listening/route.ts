import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query, queryOne } from "@/lib/db"

interface Keyword {
  id: string
  user_id: string
  keyword: string
  platform: string | null
  is_active: boolean
  created_at: string
}

interface Mention {
  id: string
  user_id: string
  keyword_id: string | null
  platform: string
  content: string
  author: string | null
  url: string | null
  sentiment: "positive" | "neutral" | "negative"
  found_at: string
}

// GET /api/v1/listening
// Returns keywords + recent mentions (matched from DB post content + mocked data)
export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const keywords = await query<Keyword>(
    `SELECT * FROM listening_keywords WHERE user_id = $1 ORDER BY created_at DESC`,
    [payload.sub]
  )

  // Fetch stored mentions
  let mentions = await query<Mention>(
    `SELECT * FROM listening_mentions WHERE user_id = $1 ORDER BY found_at DESC LIMIT 50`,
    [payload.sub]
  )

  // If no stored mentions but keywords exist, match against posts content (cheap in-DB search)
  if (mentions.length === 0 && keywords.length > 0) {
    const keywordTerms = keywords.filter((k) => k.is_active).map((k) => k.keyword)
    if (keywordTerms.length > 0) {
      const likeConditions = keywordTerms.map((_, i) => `p.content ILIKE $${i + 2}`).join(" OR ")
      const matchedPosts = await query<{
        id: string; platform: string; content: string; published_at: string
      }>(
        `SELECT id, platform, content, published_at FROM posts WHERE user_id = $1 AND status = 'published' AND (${likeConditions}) ORDER BY published_at DESC LIMIT 20`,
        [payload.sub, ...keywordTerms.map((k) => `%${k}%`)]
      )
      mentions = matchedPosts.map((p) => ({
        id: p.id,
        user_id: payload.sub,
        keyword_id: null,
        platform: p.platform,
        content: p.content,
        author: "You",
        url: null,
        sentiment: guessSentiment(p.content),
        found_at: p.published_at,
      }))
    }
  }

  // Summary stats per keyword
  const keywordStats = keywords.map((kw) => ({
    ...kw,
    mention_count: mentions.filter((m) =>
      m.content.toLowerCase().includes(kw.keyword.toLowerCase())
    ).length,
  }))

  return NextResponse.json({ keywords: keywordStats, mentions })
}

// POST /api/v1/listening — add a keyword
export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const body = await request.json().catch(() => ({}))
  const { keyword, platform } = body
  if (!keyword || keyword.trim().length === 0) {
    return NextResponse.json({ message: "keyword is required" }, { status: 400 })
  }

  const row = await queryOne<Keyword>(
    `INSERT INTO listening_keywords (user_id, keyword, platform)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id, keyword) DO UPDATE SET is_active = TRUE
     RETURNING *`,
    [payload.sub, keyword.trim(), platform ?? null]
  )
  return NextResponse.json({ keyword: row }, { status: 201 })
}

// DELETE /api/v1/listening?id=xxx — remove a keyword
export async function DELETE(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const id = new URL(request.url).searchParams.get("id")
  if (!id) return NextResponse.json({ message: "id is required" }, { status: 400 })

  await query(
    `DELETE FROM listening_keywords WHERE id = $1 AND user_id = $2`,
    [id, payload.sub]
  )
  return NextResponse.json({ success: true })
}

function guessSentiment(text: string): "positive" | "neutral" | "negative" {
  const lower = text.toLowerCase()
  const positive = ["great", "love", "amazing", "awesome", "best", "excellent", "fantastic", "happy", "good", "nice", "perfect", "wonderful"]
  const negative = ["bad", "terrible", "hate", "worst", "awful", "horrible", "disappointing", "poor", "sad", "angry", "broken", "fail"]
  const posScore = positive.filter((w) => lower.includes(w)).length
  const negScore = negative.filter((w) => lower.includes(w)).length
  if (posScore > negScore) return "positive"
  if (negScore > posScore) return "negative"
  return "neutral"
}
