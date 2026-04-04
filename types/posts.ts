export interface PublishedPost {
  id: string
  external_id: string
  platform: string
  account_id: string
  access_token: string
  page_id: string | null
}

export interface EvergreenEntry {
  id: string
  user_id: string
  post_id: string
  is_active: boolean
  last_recycled_at: string | null
  recycle_count: number
  created_at: string
  content?: string
  platform?: string
  published_at?: string
}

export interface RecurringPost {
  id: string
  user_id: string
  platform: string
  account_ids: string[]
  content: string
  tags: string[]
  media_urls: string[]
  media_source: string
  frequency: string
  interval_value: number
  next_run_at: string | null
  end_at: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}
