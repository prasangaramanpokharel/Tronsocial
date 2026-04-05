"use client"

import { useState, useEffect, useCallback, ReactNode } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Comment } from "@/types/social"

/**
 * Base comment interface extended by platform-specific implementations
 */
export interface BaseComment extends Comment {
  isHidden?: boolean
  likes?: number
  replies?: BaseComment[]
}

/**
 * Configuration for the base comment component
 * This allows different platforms to provide their own implementations
 */
export interface BaseCommentConfig<T extends BaseComment = BaseComment> {
  accountId: string
  postId?: string
  platform: "facebook" | "instagram"
  fetchEndpoint: (accountId: string, postId?: string) => string
  replyEndpoint: string
  likeEndpoint?: string
  hideEndpoint: string
  renderComment: (comment: T, handlers: CommentHandlers<T>) => ReactNode
  renderEmpty: () => ReactNode
  renderLoading: () => ReactNode
}

/**
 * Handlers for common comment operations
 */
export interface CommentHandlers<T extends BaseComment = BaseComment> {
  handleReply: (comment: T, replyText: string) => Promise<void>
  handleLike: (comment: T) => Promise<void>
  handleHide: (comment: T) => Promise<void>
  handleDelete: (comment: T) => Promise<void>
}

/**
 * Base Comments Component
 * Provides shared logic for Facebook and Instagram comments
 * Platform-specific rendering is handled via the config.renderComment prop
 */
export function BaseComments<T extends BaseComment = BaseComment>({
  accountId,
  postId,
  platform,
  fetchEndpoint,
  replyEndpoint,
  likeEndpoint,
  hideEndpoint,
  renderComment,
  renderEmpty,
  renderLoading,
}: BaseCommentConfig<T>) {
  const [comments, setComments] = useState<T[]>([])
  const [selectedComment, setSelectedComment] = useState<T | null>(null)
  const [replyText, setReplyText] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [filterStatus, setFilterStatus] = useState<"all" | "unread" | "replied">("all")
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /**
   * Fetch comments from the API
   */
  const fetchComments = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      const url = fetchEndpoint(accountId, postId)
      const response = await fetch(url, { credentials: "include" })

      if (!response.ok) {
        throw new Error(`Failed to fetch ${platform} comments`)
      }

      const data = await response.json()
      setComments(data.comments || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load comments")
    } finally {
      setIsLoading(false)
    }
  }, [accountId, postId, platform, fetchEndpoint])

  useEffect(() => {
    fetchComments()
  }, [fetchComments])

  /**
   * Handle replying to a comment
   */
  const handleReply = useCallback(
    async (comment: T) => {
      if (!replyText.trim()) return

      setIsSending(true)
      try {
        const response = await fetch(replyEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            accountId,
            commentId: comment.id,
            content: replyText,
          }),
        })

        if (!response.ok) {
          throw new Error("Failed to send reply")
        }

        // Update comment as replied/read
        setComments((prev) =>
          prev.map((c) => (c.id === comment.id ? { ...c, isRead: true } : c))
        )

        setReplyText("")
        setSelectedComment(null)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to send reply")
      } finally {
        setIsSending(false)
      }
    },
    [accountId, replyText, replyEndpoint]
  )

  /**
   * Handle liking a comment
   */
  const handleLike = useCallback(
    async (comment: T) => {
      if (!likeEndpoint) return

      try {
        const response = await fetch(likeEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            accountId,
            commentId: comment.id,
          }),
        })

        if (response.ok) {
          setComments((prev) =>
            prev.map((c) =>
              c.id === comment.id ? { ...c, likes: (c.likes || 0) + 1 } : c
            )
          )
        } else {
          setError("Failed to like comment")
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to like comment")
      }
    },
    [accountId, likeEndpoint]
  )

  /**
   * Handle hiding a comment
   */
  const handleHide = useCallback(
    async (comment: T) => {
      try {
        const response = await fetch(hideEndpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            accountId,
            commentId: comment.id,
          }),
        })

        if (response.ok) {
          setComments((prev) => prev.filter((c) => c.id !== comment.id))
        } else {
          setError("Failed to hide comment")
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to hide comment")
      }
    },
    [accountId, hideEndpoint]
  )

  /**
   * Handle deleting a comment (placeholder for future implementation)
   */
  const handleDelete = useCallback(async (comment: T) => {
    // Implement if needed
  }, [])

  /**
   * Filter comments based on search and filter status
   */
  const filteredComments = comments.filter((comment) => {
    const matchesSearch =
      !searchQuery ||
      comment.content?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      comment.author?.toLowerCase().includes(searchQuery.toLowerCase())

    const matchesFilter =
      filterStatus === "all" ||
      (filterStatus === "unread" && !comment.isRead) ||
      (filterStatus === "replied" && comment.isRead)

    return matchesSearch && matchesFilter
  })

  const handlers: CommentHandlers<T> = {
    handleReply,
    handleLike,
    handleHide,
    handleDelete,
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Comments</CardTitle>
        <CardDescription>Manage {platform} comments and interactions</CardDescription>

        {error && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="mt-4 space-y-4">
          <div className="relative">
            <Input
              type="text"
              placeholder={`Search ${platform} comments...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Tabs
            value={filterStatus}
            onValueChange={(value) =>
              setFilterStatus(value as "all" | "unread" | "replied")
            }
          >
            <TabsList className="grid grid-cols-3 w-48">
              <TabsTrigger value="all" className="text-xs">
                All
              </TabsTrigger>
              <TabsTrigger value="unread" className="text-xs">
                Unread
              </TabsTrigger>
              <TabsTrigger value="replied" className="text-xs">
                Replied
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </CardHeader>

      <CardContent>
        {isLoading ? (
          renderLoading()
        ) : filteredComments.length === 0 ? (
          renderEmpty()
        ) : (
          <div className="space-y-4">
            {filteredComments.map((comment) => (
              <div key={comment.id}>{renderComment(comment, handlers)}</div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
