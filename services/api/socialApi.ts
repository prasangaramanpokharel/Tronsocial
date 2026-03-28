import { ConnectionCredentials, SocialAccount, PostData, PostResponse } from "@/types/social"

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
