import { ConnectionCredentials, SocialAccount, PostData, PostResponse } from "@/types/social"

export async function testConnection(credentials: ConnectionCredentials): Promise<{
  success: boolean
  message: string
  accountInfo?: Partial<SocialAccount>
}> {
  try {
    const response = await fetch("/api/social/test-connection", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(credentials),
    })
    const data = await response.json()
    if (!response.ok) {
      return { success: false, message: data.message || "Connection test failed" }
    }
    return { success: true, message: "Connection successful", accountInfo: data.account }
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : "Network error occurred",
    }
  }
}

export async function connectSocialAccount(credentials: ConnectionCredentials): Promise<SocialAccount> {
  const response = await fetch("/api/social/connect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(credentials),
  })
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || "Failed to connect account")
  }
  return response.json()
}

export async function disconnectSocialAccount(accountId: string): Promise<void> {
  const response = await fetch(`/api/v1/social/accounts/${accountId}`, {
    method: "DELETE",
    credentials: "include",
  })
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || "Failed to disconnect account")
  }
}

export async function refreshAccessToken(accountId: string): Promise<{
  accessToken: string
  expiresAt: Date
}> {
  const response = await fetch(`/api/social/refresh-token/${accountId}`, {
    method: "POST",
    credentials: "include",
  })
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || "Failed to refresh token")
  }
  const data = await response.json()
  return { accessToken: data.accessToken, expiresAt: new Date(data.expiresAt) }
}

export async function publishPost(postData: PostData): Promise<PostResponse[]> {
  const response = await fetch("/api/v1/posts/publish", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(postData),
  })
  const body = await response.json()
  if (!response.ok) {
    if (body.results && Array.isArray(body.results)) {
      return body.results as PostResponse[]
    }
    throw new Error(body.message || "Failed to publish post")
  }
  return body as PostResponse[]
}

export async function uploadMedia(file: File, accountId?: string): Promise<{
  url: string
  publicUrl: string
  mediaId: string
  file?: {
    id: string
    url: string
    publicUrl: string
    secureUrl: string
    filename: string
    size: number
    type: string
    format: string
    platform: string
    userId: string
  }
}> {
  const formData = new FormData()
  formData.append("file", file)
  if (accountId) formData.append("accountId", accountId)
  const response = await fetch("/api/v1/media/upload", {
    method: "POST",
    credentials: "include",
    body: formData,
  })
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || "Failed to upload media")
  }
  return response.json()
}

export function uploadMediaWithProgress(
  file: File,
  onProgress: (pct: number) => void,
  accountId?: string,
): Promise<{ 
  url: string; 
  publicUrl: string; 
  mediaId: string;
  file?: {
    id: string
    url: string
    publicUrl: string
    secureUrl: string
    filename: string
    size: number
    type: string
    format: string
    platform: string
    userId: string
  }
}> {
  return new Promise((resolve, reject) => {
    const formData = new FormData()
    formData.append("file", file)
    if (accountId) formData.append("accountId", accountId)
    const xhr = new XMLHttpRequest()
    xhr.withCredentials = true
    xhr.upload.addEventListener("progress", (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100))
    })
    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try { resolve(JSON.parse(xhr.responseText)) }
        catch { reject(new Error("Invalid response from upload API")) }
      } else {
        try { 
          const errorData = JSON.parse(xhr.responseText)
          if (xhr.status === 413 && errorData.fileSizeMB && errorData.maxSizeMB) {
            reject(new Error(`File too large: ${errorData.fileSizeMB}MB (max: ${errorData.maxSizeMB}MB)`))
          } else {
            reject(new Error(errorData.message || "Failed to upload media"))
          }
        }
        catch { 
          if (xhr.status === 413) {
            reject(new Error("File too large for upload"))
          } else {
            reject(new Error("Failed to upload media"))
          }
        }
      }
    })
    xhr.addEventListener("error", () => reject(new Error("Network error during upload")))
    xhr.open("POST", "/api/v1/media/upload")
    xhr.send(formData)
  })
}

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
  const response = await fetch(`/api/analytics/${accountId}?${queryParams}`, {
    credentials: "include",
  })
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || "Failed to fetch analytics")
  }
  return response.json()
}

export async function fetchPostComments(accountId: string, postId?: string) {
  const url = postId
    ? `/api/engagement/${accountId}/comments?postId=${postId}`
    : `/api/engagement/${accountId}/comments`
  const response = await fetch(url, { credentials: "include" })
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || "Failed to fetch comments")
  }
  return response.json()
}

export async function replyToComment(
  accountId: string,
  commentId: string,
  content: string
) {
  const response = await fetch(`/api/engagement/${accountId}/reply`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ commentId, content }),
  })
  if (!response.ok) {
    const error = await response.json()
    throw new Error(error.message || "Failed to reply to comment")
  }
  return response.json()
}
