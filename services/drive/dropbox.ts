/**
 * Dropbox Integration Service
 * Handles file uploads and management with Dropbox
 */

import { DriveConfig, MediaFile } from "@/types/social"

const DROPBOX_API = "https://api.dropboxapi.com/2"
const DROPBOX_CONTENT_API = "https://content.dropboxapi.com/2"

export class DropboxService {
  private accessToken: string
  private folderPath: string

  constructor(config: DriveConfig) {
    this.accessToken = config.accessToken
    this.folderPath = config.folderPath || "/VibeSocial"
  }

  /**
   * Initialize OAuth flow for Dropbox
   */
  static getAuthUrl(redirectUri: string, clientId: string): string {
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      token_access_type: "offline",
    })
    
    return `https://www.dropbox.com/oauth2/authorize?${params}`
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
    const response = await fetch("https://api.dropboxapi.com/oauth2/token", {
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
   * Upload file to Dropbox
   */
  async uploadFile(file: File, filename?: string): Promise<MediaFile> {
    try {
      const path = `${this.folderPath}/${filename || file.name}`
      
      // Read file as array buffer
      const fileData = await file.arrayBuffer()

      // Upload file
      const response = await fetch(`${DROPBOX_CONTENT_API}/files/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Dropbox-API-Arg": JSON.stringify({
            path,
            mode: "add",
            autorename: true,
            mute: false,
          }),
          "Content-Type": "application/octet-stream",
        },
        body: fileData,
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error_summary || "Failed to upload to Dropbox")
      }

      const data = await response.json()

      // Create shared link
      const sharedLink = await this.createSharedLink(data.path_display)

      return {
        id: data.id,
        name: data.name,
        url: sharedLink,
        type: file.type,
        size: data.size,
        source: "dropbox",
        uploadedAt: new Date(),
      }
    } catch (error) {
      console.error("Dropbox upload failed:", error)
      throw error
    }
  }

  /**
   * Create shared link for file
   */
  private async createSharedLink(path: string): Promise<string> {
    try {
      // Check if link already exists
      const listResponse = await fetch(`${DROPBOX_API}/sharing/list_shared_links`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ path }),
      })

      if (listResponse.ok) {
        const listData = await listResponse.json()
        if (listData.links && listData.links.length > 0) {
          return this.convertToDirectLink(listData.links[0].url)
        }
      }

      // Create new shared link
      const response = await fetch(`${DROPBOX_API}/sharing/create_shared_link_with_settings`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          path,
          settings: {
            requested_visibility: "public",
          },
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to create shared link")
      }

      const data = await response.json()
      return this.convertToDirectLink(data.url)
    } catch (error) {
      console.error("Failed to create Dropbox shared link:", error)
      throw error
    }
  }

  /**
   * Convert Dropbox share link to direct link
   */
  private convertToDirectLink(url: string): string {
    return url.replace("www.dropbox.com", "dl.dropboxusercontent.com").replace("?dl=0", "")
  }

  /**
   * List files in folder
   */
  async listFiles(): Promise<MediaFile[]> {
    try {
      const response = await fetch(`${DROPBOX_API}/files/list_folder`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          path: this.folderPath,
          recursive: false,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error_summary || "Failed to list files")
      }

      const data = await response.json()

      const mediaFiles: MediaFile[] = []
      
      for (const entry of data.entries) {
        if (entry[".tag"] === "file") {
          try {
            const sharedLink = await this.createSharedLink(entry.path_display)
            mediaFiles.push({
              id: entry.id,
              name: entry.name,
              url: sharedLink,
              type: this.getMimeType(entry.name),
              size: entry.size,
              source: "dropbox",
              uploadedAt: new Date(entry.client_modified),
            })
          } catch (error) {
            console.error(`Failed to get link for ${entry.name}:`, error)
          }
        }
      }

      return mediaFiles
    } catch (error) {
      console.error("Failed to list Dropbox files:", error)
      throw error
    }
  }

  /**
   * Delete file from Dropbox
   */
  async deleteFile(path: string): Promise<void> {
    try {
      const response = await fetch(`${DROPBOX_API}/files/delete_v2`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ path }),
      })

      if (!response.ok) {
        throw new Error("Failed to delete file")
      }
    } catch (error) {
      console.error("Failed to delete Dropbox file:", error)
      throw error
    }
  }

  /**
   * Create folder in Dropbox
   */
  async createFolder(folderName: string): Promise<void> {
    try {
      const response = await fetch(`${DROPBOX_API}/files/create_folder_v2`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          path: `${this.folderPath}/${folderName}`,
          autorename: false,
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error_summary || "Failed to create folder")
      }
    } catch (error) {
      console.error("Failed to create Dropbox folder:", error)
      throw error
    }
  }

  /**
   * Get MIME type from filename
   */
  private getMimeType(filename: string): string {
    const extension = filename.split(".").pop()?.toLowerCase()
    const mimeTypes: Record<string, string> = {
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      png: "image/png",
      gif: "image/gif",
      webp: "image/webp",
      mp4: "video/mp4",
      mov: "video/quicktime",
      avi: "video/x-msvideo",
    }
    return mimeTypes[extension || ""] || "application/octet-stream"
  }
}
