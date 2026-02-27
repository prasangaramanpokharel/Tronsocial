/**
 * Azure Blob Storage Service
 *
 * Blob path convention:
 *   storage/{userFullName}/{platform}/{filename}
 *
 * Example:
 *   storage/RAM HARI/facebook/1234567890_photo.jpg
 *
 * All path operations are server-side only.
 * The container is private — blobs are NEVER publicly accessible.
 * Files are served exclusively through /api/v1/storage/[...path]
 * which enforces the full 3-step auth check.
 */

import {
  BlobServiceClient,
  ContainerClient,
  StorageSharedKeyCredential,
  BlobDownloadResponseParsed,
} from "@azure/storage-blob"

// ---------------------------------------------------------------------------
// Allowed file types and size limit
// ---------------------------------------------------------------------------
export const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "video/mp4",
  "video/quicktime",
]
export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024 // 50 MB

// ---------------------------------------------------------------------------
// Build the blob path from user name + platform + filename
// ---------------------------------------------------------------------------
/**
 * Sanitise a path segment: lowercase, replace spaces with underscores,
 * strip any characters that are not alphanumeric, underscore, or hyphen.
 */
export function sanitiseSegment(segment: string): string {
  return segment
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_\-]/g, "")
}

export function buildBlobPath(
  userFullName: string,
  platform: string,
  filename: string
): string {
  const safeName = sanitiseSegment(userFullName)
  const safePlatform = sanitiseSegment(platform)
  // Keep original filename extension but sanitise the stem
  const lastDot = filename.lastIndexOf(".")
  const stem = lastDot > 0 ? filename.slice(0, lastDot) : filename
  const ext = lastDot > 0 ? filename.slice(lastDot) : ""
  const safeFilename = sanitiseSegment(stem) + ext.toLowerCase()
  return `storage/${safeName}/${safePlatform}/${safeFilename}`
}

/**
 * Extract the userFullName segment from a blob path:
 *   storage/{userFullName}/{platform}/{filename}
 * Returns null if the path does not match the expected format.
 */
export function extractNameFromPath(blobPath: string): string | null {
  const parts = blobPath.split("/")
  // Expected: ["storage", userFullName, platform, filename]
  if (parts.length < 4 || parts[0] !== "storage") return null
  return parts[1].replace(/_/g, " ") // restore spaces for comparison
}

// ---------------------------------------------------------------------------
// Azure client singleton (lazy-initialised)
// ---------------------------------------------------------------------------
let _containerClient: ContainerClient | null = null

function getContainerClient(): ContainerClient {
  if (_containerClient) return _containerClient

  const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING
  const containerName =
    process.env.AZURE_STORAGE_CONTAINER_NAME || "vibe-social-media"

  if (!connectionString) {
    throw new Error(
      "AZURE_STORAGE_CONNECTION_STRING is not set. " +
        "Add it to your .env file. " +
        "Get it from Azure Portal → Storage account → Access keys."
    )
  }

  const blobServiceClient =
    BlobServiceClient.fromConnectionString(connectionString)
  _containerClient = blobServiceClient.getContainerClient(containerName)
  return _containerClient
}

// ---------------------------------------------------------------------------
// Ensure container exists (called once at startup / first use)
// ---------------------------------------------------------------------------
let _containerReady = false

async function ensureContainer(): Promise<void> {
  if (_containerReady) return
  const client = getContainerClient()
  // private access — no public blob access (undefined = private by default in Azure)
  await client.createIfNotExists()
  _containerReady = true
}

// ---------------------------------------------------------------------------
// Upload
// ---------------------------------------------------------------------------
export interface UploadResult {
  blobPath: string   // e.g. "storage/ram_hari/facebook/photo.jpg"
  url: string        // internal API URL — NOT a direct Azure URL
  size: number
  mimeType: string
}

export async function uploadToAzure(
  buffer: Buffer,
  mimeType: string,
  blobPath: string
): Promise<UploadResult> {
  await ensureContainer()

  const client = getContainerClient()
  const blockBlobClient = client.getBlockBlobClient(blobPath)

  await blockBlobClient.uploadData(buffer, {
    blobHTTPHeaders: { blobContentType: mimeType },
  })

  // Internal API URL — never expose direct Azure SAS/public URL
  const internalUrl = `/api/v1/storage/${blobPath}`

  return {
    blobPath,
    url: internalUrl,
    size: buffer.length,
    mimeType,
  }
}

// ---------------------------------------------------------------------------
// Download (stream blob back through the API)
// ---------------------------------------------------------------------------
export interface DownloadResult {
  stream: NodeJS.ReadableStream
  contentType: string
  contentLength: number
}

export async function downloadFromAzure(
  blobPath: string
): Promise<DownloadResult> {
  await ensureContainer()

  const client = getContainerClient()
  const blockBlobClient = client.getBlockBlobClient(blobPath)

  // Check existence first for a cleaner 404
  const exists = await blockBlobClient.exists()
  if (!exists) {
    throw new Error("BLOB_NOT_FOUND")
  }

  const downloadResponse: BlobDownloadResponseParsed =
    await blockBlobClient.download(0)

  if (!downloadResponse.readableStreamBody) {
    throw new Error("BLOB_STREAM_UNAVAILABLE")
  }

  return {
    stream: downloadResponse.readableStreamBody as NodeJS.ReadableStream,
    contentType:
      downloadResponse.contentType || "application/octet-stream",
    contentLength: downloadResponse.contentLength || 0,
  }
}

// ---------------------------------------------------------------------------
// Delete
// ---------------------------------------------------------------------------
export async function deleteFromAzure(blobPath: string): Promise<void> {
  await ensureContainer()
  const client = getContainerClient()
  const blockBlobClient = client.getBlockBlobClient(blobPath)
  await blockBlobClient.deleteIfExists()
}

// ---------------------------------------------------------------------------
// List blobs under a prefix (for a user's folder)
// ---------------------------------------------------------------------------
export interface BlobInfo {
  blobPath: string
  url: string
  size: number
  lastModified: Date
}

export async function listUserBlobs(
  userFullName: string,
  platform?: string
): Promise<BlobInfo[]> {
  await ensureContainer()

  const safeName = sanitiseSegment(userFullName)
  const prefix = platform
    ? `storage/${safeName}/${sanitiseSegment(platform)}/`
    : `storage/${safeName}/`

  const client = getContainerClient()
  const results: BlobInfo[] = []

  for await (const blob of client.listBlobsFlat({ prefix })) {
    results.push({
      blobPath: blob.name,
      url: `/api/v1/storage/${blob.name}`,
      size: blob.properties.contentLength || 0,
      lastModified: blob.properties.lastModified || new Date(),
    })
  }

  return results
}
