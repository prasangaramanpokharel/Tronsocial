import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { AdapterFactory } from "@/services/api/adapters"
import type { Platform } from "@/types/social"

async function handleMediaRequest(
  mediaType: "photos" | "videos" | "feed",
  request: NextRequest
) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(request.url)
  const accountId = searchParams.get("account_id")
  const platform = searchParams.get("platform") || "facebook"
  const limit = parseInt(searchParams.get("limit") || "10", 10)
  const since = searchParams.get("since")
    ? Math.floor(new Date(searchParams.get("since")!).getTime() / 1000)
    : undefined
  const until = searchParams.get("until")
    ? Math.floor(new Date(searchParams.get("until")!).getTime() / 1000)
    : undefined

  if (!accountId) {
    return NextResponse.json({ message: "account_id is required" }, { status: 400 })
  }

  try {
    const account = await query<{
      access_token: string
      page_id: string | null
    }>(
      `SELECT access_token, page_id FROM social_accounts 
       WHERE user_id = $1 AND account_id = $2 AND platform = $3 AND connection_status = 'connected'`,
      [payload.sub, accountId, platform]
    )

    if (account.length === 0) {
      return NextResponse.json({ message: "Account not found" }, { status: 404 })
    }

    const adapter = AdapterFactory.getAdapter(
      platform as Platform,
      account[0].access_token,
      accountId,
      account[0].page_id ?? undefined
    )

    let data
    if (mediaType === "photos") {
      if (!adapter.fetchPagePhotos) {
        return NextResponse.json({ message: "Photos not supported for this platform" }, { status: 400 })
      }
      data = await adapter.fetchPagePhotos(limit, since, until)
      return NextResponse.json({ photos: data })
    } else if (mediaType === "videos") {
      if (!adapter.fetchPageVideos) {
        return NextResponse.json({ message: "Videos not supported for this platform" }, { status: 400 })
      }
      data = await adapter.fetchPageVideos(limit, since, until)
      return NextResponse.json({ videos: data })
    } else if (mediaType === "feed") {
      if (!adapter.fetchPageFeed) {
        return NextResponse.json({ message: "Feed not supported for this platform" }, { status: 400 })
      }
      data = await adapter.fetchPageFeed(limit, since, until)
      return NextResponse.json({ feed: data })
    }

    return NextResponse.json({ message: "Invalid media type" }, { status: 400 })
  } catch (err) {
    const message = err instanceof Error ? err.message : `Failed to fetch ${mediaType}`
    return NextResponse.json({ message }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  const { pathname } = new URL(request.url)
  const mediaType = pathname.split("/").pop() as "photos" | "videos" | "feed"

  return handleMediaRequest(mediaType, request)
}
