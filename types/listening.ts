export interface Keyword {
  id: string
  user_id: string
  keyword: string
  platform: string | null
  is_active: boolean
  created_at: string
}

export interface Mention {
  id: string
  user_id: string
  keyword_id: string | null
  platform: string
  content: string
  author: string | null
  url: string | null
  sentiment: "positive" | "neutral" | "negative"
  found_at: string
}
