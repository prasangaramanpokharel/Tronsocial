/**
 * Social Media API Service
 * Handles all API interactions with social media platforms
 */

import { ConnectionCredentials, SocialAccount, PostData, PostResponse } from "@/types/social"

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api"

/**
 * Test connection to a social media platform
 */
export async function testConnection(credentials: ConnectionCredentials): Promise<{
  success: boolean
  message: string
  accountInfo?: Partial<SocialAccount>
}> {
  try {
    const response = await fetch(`${API_BASE_URL}/social/test-connection`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(credentials),
    })

    const data = await response.json()
    
    if (!response.ok) {
      return {
        success: false,
        message: data.message || "Connection test failed",
      }
    }

    return {
      success: true,
      message: "Connection successful",
      accountInfo: data.account,
    }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : "Network error occurred",
    }
  }
}

/**
 * Connect a new social media account
 */
export async function connectSocialAccount(credentials: ConnectionCredentials): Promise<SocialAccount> {
  const response = await fetch(`${API_BASE_URL}/social/connect`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(credentials),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || "Failed to connect account")
  }

  return response.json()
}

/**
 * Disconnect a social media account
 */
export async function disconnectSocialAccount(accountId: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/v1/social/accounts/${accountId}`, {
    method: "DELETE",
    credentials: "include",
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || "Failed to disconnect account")
  }
}

/**
 * Refresh access token for an account
 */
export async function refreshAccessToken(accountId: string): Promise<{
  accessToken: string
  expiresAt: Date
}> {
  const response = await fetch(`${API_BASE_URL}/social/refresh-token/${accountId}`, {
    method: "POST",
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || "Failed to refresh token")
  }

  const data = await response.json()
  return {
    accessToken: data.accessToken,
    expiresAt: new Date(data.expiresAt),
  }
}

/**
 * Schedule or publish a post to multiple accounts
 */
export async function publishPost(postData: PostData): Promise<PostResponse[]> {
  const response = await fetch(`${API_BASE_URL}/posts/publish`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(postData),
  })

  const body = await response.json()

  // When all accounts fail the API returns 500 with { message, results }.
  // Return the per-account results array so the caller can surface granular errors.
  if (!response.ok) {
    if (body.results && Array.isArray(body.results)) {
      return body.results as PostResponse[]
    }
    throw new Error(body.message || "Failed to publish post")
  }

  return body as PostResponse[]
}

/**
 * Upload media file
 */
export async function uploadMedia(file: File, accountId?: string): Promise<{
  url: string
  mediaId: string
}> {
  const formData = new FormData()
  formData.append("file", file)
  if (accountId) {
    formData.append("accountId", accountId)
  }

  const response = await fetch(`${API_BASE_URL}/media/upload`, {
    method: "POST",
    body: formData,
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || "Failed to upload media")
  }

  return response.json()
}

/**
 * Fetch account analytics
 */
export async function fetchAccountAnalytics(accountId: string, params: {
  startDate: Date
  endDate: Date
  metrics?: string[]
}) {
  const queryParams = new URLSearchParams({
    startDate: params.startDate.toISOString(),
    endDate: params.endDate.toISOString(),
    ...(params.metrics && { metrics: params.metrics.join(",") }),
  })

  const response = await fetch(
    `${API_BASE_URL}/analytics/${accountId}?${queryParams}`,
    {
      method: "GET",
    }
  )

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || "Failed to fetch analytics")
  }

  return response.json()
}

/**
 * Fetch comments for a post
 */
export async function fetchPostComments(accountId: string, postId?: string) {
  const url = postId 
    ? `${API_BASE_URL}/engagement/${accountId}/comments?postId=${postId}`
    : `${API_BASE_URL}/engagement/${accountId}/comments`

  const response = await fetch(url, {
    method: "GET",
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || "Failed to fetch comments")
  }

  return response.json()
}

/**
 * Reply to a comment
 */
export async function replyToComment(
  accountId: string,
  commentId: string,
  content: string
) {
  const response = await fetch(`${API_BASE_URL}/engagement/${accountId}/reply`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ commentId, content }),
  })

  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || "Failed to reply to comment")
  }

  return response.json()
}
