export interface TikTokWebhookPayload {
  event?: string
  type?: string
  open_id?: string
  video?: {
    id?: string
    status?: string
  }
  [key: string]: unknown
}
