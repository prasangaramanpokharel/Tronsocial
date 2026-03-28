import {
  BlobServiceClient,
  ContainerClient,
  StorageSharedKeyCredential,
  BlobDownloadResponseParsed,
} from "@azure/storage-blob"
import { ALLOWED_MIME_TYPES as ALLOWED_MIME_TYPES_DEFAULT, MAX_FILE_SIZE_BYTES as MAX_FILE_SIZE_BYTES_DEFAULT } from "@/lib/constants"

// Re-export constants from lib/constants
export const ALLOWED_MIME_TYPES = ALLOWED_MIME_TYPES_DEFAULT
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_BYTES_DEFAULT

export function sanitiseSegment(segment: string): string {
  return segment
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_\-]/g, "")
}

export function buildBlobPath(
  userId: string,
  platform: string,
  filename: string
): string {
  const safePlatform = sanitiseSegment(platform)
  const lastDot = filename.lastIndexOf(".")
  const stem = lastDot > 0 ? filename.slice(0, lastDot) : filename
  const ext = lastDot > 0 ? filename.slice(lastDot) : ""
  const safeFilename = sanitiseSegment(stem) + ext.toLowerCase()
  return `storage/${userId}/${safePlatform}/${safeFilename}`
}

export function extractUserIdFromPath(blobPath: string): string | null {
  const parts = blobPath.split("/")
  if (parts.length < 4 || parts[0] !== "storage") return null
  return parts[1]
}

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

let _containerReady = false

async function ensureContainer(): Promise<void> {
  if (_containerReady) return
  const client = getContainerClient()
  await client.createIfNotExists()
  _containerReady = true
}

export interface UploadResult {
  blobPath: string
  url: string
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

  const internalUrl = `/api/v1/storage/${blobPath}`

  return {
    blobPath,
    url: internalUrl,
    size: buffer.length,
    mimeType,
  }
}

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

export async function deleteFromAzure(blobPath: string): Promise<void> {
  await ensureContainer()
  const client = getContainerClient()
  const blockBlobClient = client.getBlockBlobClient(blobPath)
  await blockBlobClient.deleteIfExists()
}

export interface BlobInfo {
  blobPath: string
  url: string
  size: number
  lastModified: Date
}

export async function listUserBlobs(
  userId: string,
  platform?: string
): Promise<BlobInfo[]> {
  await ensureContainer()

  const prefix = platform
    ? `storage/${userId}/${sanitiseSegment(platform)}/`
    : `storage/${userId}/`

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
