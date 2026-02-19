/**
 * Google Drive Integration Service
 * Handles file uploads and management with Google Drive
 */

import { DriveConfig, MediaFile } from "@/types/social"

const GOOGLE_DRIVE_API = "https://www.googleapis.com/drive/v3"
const GOOGLE_UPLOAD_API = "https://www.googleapis.com/upload/drive/v3"

export class GoogleDriveService {
  private accessToken: string
  private folderId?: string

  constructor(config: DriveConfig) {
    this.accessToken = config.accessToken
    this.folderId = config.folderId
  }

  /**
   * Initialize OAuth flow for Google Drive
   */
  static getAuthUrl(redirectUri: string, clientId: string): string {
    const scope = "https://www.googleapis.com/auth/drive.file"
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope,
      access_type: "offline",
      prompt: "consent",
    })
    
    return `https://accounts.google.com/o/oauth2/v2/auth?${params}`
  }

  /**
   * Exchange authorization code for access token
   */
  static async exchangeCodeForToken(
    code: string,
    clientId: string,
    clientSecret: string,
    redirectUri: string
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error_description || "Failed to exchange code for token")
    }

    const data = await response.json()
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
    }
  }

  /**
   * Upload file to Google Drive
   */
  async uploadFile(file: File, filename?: string): Promise<MediaFile> {
    try {
      // Create file metadata
      const metadata = {
        name: filename || file.name,
        mimeType: file.type,
        ...(this.folderId && { parents: [this.folderId] }),
      }

      // Upload file
      const formData = new FormData()
      formData.append(
        "metadata",
        new Blob([JSON.stringify(metadata)], { type: "application/json" })
      )
      formData.append("file", file)

      const response = await fetch(
        `${GOOGLE_UPLOAD_API}/files?uploadType=multipart&fields=id,name,mimeType,size,webViewLink,thumbnailLink`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
          },
          body: formData,
        }
      )

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error?.message || "Failed to upload to Google Drive")
      }

      const data = await response.json()

      // Make file publicly accessible
      await this.makeFilePublic(data.id)

      // Get public URL
      const publicUrl = `https://drive.google.com/uc?export=view&id=${data.id}`

      return {
        id: data.id,
        name: data.name,
        url: publicUrl,
        type: data.mimeType,
        size: parseInt(data.size),
        source: "google-drive",
        uploadedAt: new Date(),
      }
    } catch (error) {
      console.error("Google Drive upload failed:", error)
      throw error
    }
  }

  /**
   * Make file publicly accessible
   */
  private async makeFilePublic(fileId: string): Promise<void> {
    await fetch(`${GOOGLE_DRIVE_API}/files/${fileId}/permissions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        role: "reader",
        type: "anyone",
      }),
    })
  }

  /**
   * List files in folder
   */
  async listFiles(pageSize: number = 50): Promise<MediaFile[]> {
    try {
      const query = this.folderId
        ? `'${this.folderId}' in parents and trashed=false`
        : "trashed=false"

      const params = new URLSearchParams({
        q: query,
        pageSize: pageSize.toString(),
        fields: "files(id,name,mimeType,size,webViewLink,thumbnailLink,createdTime)",
        orderBy: "createdTime desc",
      })

      const response = await fetch(`${GOOGLE_DRIVE_API}/files?${params}`, {
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
        },
      })

      if (!response.ok) {
        throw new Error("Failed to list files")
      }

      const data = await response.json()

      return data.files.map((file: any) => ({
        id: file.id,
        name: file.name,
        url: `https://drive.google.com/uc?export=view&id=${file.id}`,
        type: file.mimeType,
        size: parseInt(file.size || 0),
        source: "google-drive",
        uploadedAt: new Date(file.createdTime),
      }))
    } catch (error) {
      console.error("Failed to list Google Drive files:", error)
      throw error
    }
  }

  /**
   * Delete file from Google Drive
   */
  async deleteFile(fileId: string): Promise<void> {
    try {
      const response = await fetch(`${GOOGLE_DRIVE_API}/files/${fileId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
        },
      })

      if (!response.ok) {
        throw new Error("Failed to delete file")
      }
    } catch (error) {
      console.error("Failed to delete Google Drive file:", error)
      throw error
    }
  }

  /**
   * Create folder in Google Drive
   */
  async createFolder(folderName: string): Promise<string> {
    try {
      const metadata = {
        name: folderName,
        mimeType: "application/vnd.google-apps.folder",
        ...(this.folderId && { parents: [this.folderId] }),
      }

      const response = await fetch(`${GOOGLE_DRIVE_API}/files`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(metadata),
      })

      if (!response.ok) {
        throw new Error("Failed to create folder")
      }

      const data = await response.json()
      return data.id
    } catch (error) {
      console.error("Failed to create Google Drive folder:", error)
      throw error
    }
  }
}
