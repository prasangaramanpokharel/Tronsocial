"use client"

import { useState, useCallback } from "react"

interface PhotoData {
  id: string
  createdTime: string
  link: string
  picture: string
  name?: string
}

interface VideoData {
  id: string
  title?: string
  description?: string
  createdTime: string
  length: number
  views: number
  permalinkUrl: string
}

interface FeedData {
  id: string
  message: string
  createdTime: string
  permalinkUrl: string
  reactions: number
  comments: number
  shares: number
}

export function useMediaLibrary() {
  const [photos, setPhotos] = useState<PhotoData[]>([])
  const [videos, setVideos] = useState<VideoData[]>([])
  const [feed, setFeed] = useState<FeedData[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const buildParams = (accountId: string, platform: string, limit: number, since?: string, until?: string) => {
    const params = new URLSearchParams({ account_id: accountId, platform, limit: limit.toString() })
    if (since) params.append("since", since)
    if (until) params.append("until", until)
    return params
  }

  const fetchPhotos = useCallback(
    async (accountId: string, platform: string, limit: number = 10, since?: string, until?: string) => {
      setLoading(true)
      setError(null)
      try {
        const params = buildParams(accountId, platform, limit, since, until)
        const res = await fetch(`/api/v1/media/photos?${params}`, { credentials: "include" })
        if (!res.ok) throw new Error("Failed to fetch photos")
        const data = await res.json()
        setPhotos(data.photos || [])
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch photos")
      } finally {
        setLoading(false)
      }
    },
    []
  )

  const fetchVideos = useCallback(
    async (accountId: string, platform: string, limit: number = 10, since?: string, until?: string) => {
      setLoading(true)
      setError(null)
      try {
        const params = buildParams(accountId, platform, limit, since, until)
        const res = await fetch(`/api/v1/media/videos?${params}`, { credentials: "include" })
        if (!res.ok) throw new Error("Failed to fetch videos")
        const data = await res.json()
        setVideos(data.videos || [])
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch videos")
      } finally {
        setLoading(false)
      }
    },
    []
  )

  const fetchFeed = useCallback(
    async (accountId: string, platform: string, limit: number = 10, since?: string, until?: string) => {
      setLoading(true)
      setError(null)
      try {
        const params = buildParams(accountId, platform, limit, since, until)
        const res = await fetch(`/api/v1/media/feed?${params}`, { credentials: "include" })
        if (!res.ok) throw new Error("Failed to fetch feed")
        const data = await res.json()
        setFeed(data.feed || [])
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to fetch feed")
      } finally {
        setLoading(false)
      }
    },
    []
  )

  return {
    photos,
    videos,
    feed,
    loading,
    error,
    fetchPhotos,
    fetchVideos,
    fetchFeed,
  }
}

