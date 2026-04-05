"use client"

import { useState, useEffect, useCallback } from "react"
import Image from "next/image"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  MessageSquare, Send, Heart, Reply, MoreHorizontal, Eye, Trash2,
  Instagram, User, Clock, Filter, Search, RefreshCw
} from "lucide-react"
import { formatRelativeTime } from "@/utils/formatting"
import { Comment } from "@/types/social"

interface InstagramComment extends Comment {
  // Instagram-specific fields
  likes?: number
  replies?: InstagramComment[]
  mediaUrl?: string
  isHidden?: boolean
  canReply?: boolean
  canDelete?: boolean
}

interface InstagramCommentsProps {
  accountId: string
  postId?: string // Optional - for specific post comments
}

export function InstagramComments({ accountId, postId }: InstagramCommentsProps) {
  const [comments, setComments] = useState<InstagramComment[]>([])
  const [selectedComment, setSelectedComment] = useState<InstagramComment | null>(null)
  const [replyText, setReplyText] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [filterStatus, setFilterStatus] = useState<"all" | "unread" | "replied">("all")
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchComments = useCallback(async () => {
    setIsLoading(true)
    setError(null)

    try {
      const url = postId 
        ? `/api/v1/instagram/comments?accountId=${accountId}&postId=${postId}`
        : `/api/v1/instagram/comments?accountId=${accountId}`
      
      const response = await fetch(url, { credentials: "include" })
      
      if (!response.ok) {
        throw new Error("Failed to fetch Instagram comments")
      }

      const data = await response.json()
      setComments(data.comments || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load comments")
    } finally {
      setIsLoading(false)
    }
  }, [accountId, postId])

  useEffect(() => {
    fetchComments()
  }, [fetchComments])

  const handleReply = async (comment: InstagramComment) => {
    if (!replyText.trim()) return

    setIsSending(true)
    try {
      const response = await fetch("/api/v1/instagram/comments/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          accountId,
          commentId: comment.id,
          content: replyText
        })
      })

      if (!response.ok) {
        throw new Error("Failed to send reply")
      }

      // Update comment as replied
      setComments(prev => prev.map(c => 
        c.id === comment.id 
          ? { ...c, isRead: true }
          : c
      ))

      setReplyText("")
      setSelectedComment(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reply")
    } finally {
      setIsSending(false)
    }
  }

   const handleLikeComment = async (comment: InstagramComment) => {
     try {
       const response = await fetch("/api/v1/instagram/comments/like", {
         method: "POST",
         headers: { "Content-Type": "application/json" },
         credentials: "include",
         body: JSON.stringify({
           accountId,
           commentId: comment.id
         })
       })

       if (response.ok) {
         // Update comment likes count
         setComments(prev => prev.map(c => 
           c.id === comment.id 
             ? { ...c, likes: (c.likes || 0) + 1 }
             : c
         ))
       } else {
         setError("Failed to like comment")
       }
     } catch (err) {
       setError(err instanceof Error ? err.message : "Failed to like comment")
     }
   }

   const handleHideComment = async (comment: InstagramComment) => {
     try {
       const response = await fetch("/api/v1/instagram/comments/hide", {
         method: "POST",
         headers: { "Content-Type": "application/json" },
         credentials: "include",
         body: JSON.stringify({
           accountId,
           commentId: comment.id
         })
       })

       if (response.ok) {
         // Remove hidden comment from list
         setComments(prev => prev.filter(c => c.id !== comment.id))
       } else {
         setError("Failed to hide comment")
       }
     } catch (err) {
       setError(err instanceof Error ? err.message : "Failed to hide comment")
     }
   }

  const filteredComments = comments.filter(comment => {
    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      if (!comment.content.toLowerCase().includes(query) && 
          !comment.author.toLowerCase().includes(query)) {
        return false
      }
    }

    // Apply status filter
    switch (filterStatus) {
      case "unread":
        return !comment.isRead
      case "replied":
        return comment.isRead
      default:
        return true
    }
  })

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Instagram className="h-5 w-5 text-pink-500" />
            Instagram Comments
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex gap-3 p-4 bg-muted rounded-lg animate-pulse">
                <div className="h-10 w-10 bg-muted-foreground/20 rounded-full" />
                <div className="flex-1">
                  <div className="h-4 bg-muted-foreground/20 rounded w-1/4 mb-2" />
                  <div className="h-4 bg-muted-foreground/20 rounded w-3/4 mb-1" />
                  <div className="h-3 bg-muted-foreground/20 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardContent className="pt-6 text-center">
          <Instagram className="h-8 w-8 mx-auto text-muted-foreground mb-4" />
          <p className="text-sm text-muted-foreground mb-4">{error}</p>
          <Button variant="outline" size="sm" onClick={fetchComments}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Retry
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Instagram className="h-5 w-5 text-pink-500" />
            Instagram Comments
            {comments.length > 0 && (
              <Badge variant="secondary">
                {filteredComments.length}
              </Badge>
            )}
          </CardTitle>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchComments}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
        
        {/* Search and Filter Controls */}
        <div className="flex gap-2 mt-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search comments or authors..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          <Tabs value={filterStatus} onValueChange={(value) => setFilterStatus(value as "all" | "unread" | "replied")}>
            <TabsList className="grid grid-cols-3 w-48">
              <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
              <TabsTrigger value="unread" className="text-xs">Unread</TabsTrigger>
              <TabsTrigger value="replied" className="text-xs">Replied</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </CardHeader>
      
      <CardContent>
        {filteredComments.length === 0 ? (
          <div className="text-center py-8">
            <MessageSquare className="h-8 w-8 mx-auto text-muted-foreground mb-4" />
            <p className="text-sm text-muted-foreground">
              {searchQuery || filterStatus !== "all" 
                ? "No comments match your filters" 
                : "No Instagram comments yet"}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredComments.map((comment) => (
              <div 
                key={comment.id}
                className={`p-4 rounded-lg border transition-colors ${
                  !comment.isRead ? "bg-blue-50 dark:bg-blue-950/20 border-blue-200" : "bg-muted/30"
                } ${
                  selectedComment?.id === comment.id ? "ring-2 ring-pink-500" : ""
                }`}
              >
                <div className="flex gap-3">
                  {/* Author Avatar */}
                  <div className="relative">
                    {comment.authorAvatar ? (
                      <Image
                        src={comment.authorAvatar}
                        alt={comment.author}
                        width={40}
                        height={40}
                        className="rounded-full"
                      />
                    ) : (
                      <div className="w-10 h-10 bg-pink-500 rounded-full flex items-center justify-center">
                        <User className="h-5 w-5 text-white" />
                      </div>
                    )}
                    {!comment.isRead && (
                      <div className="absolute -top-1 -right-1 w-3 h-3 bg-blue-500 rounded-full" />
                    )}
                  </div>

                  {/* Comment Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-sm">{comment.author}</span>
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatRelativeTime(new Date(comment.timestamp))}
                      </span>
                      {!comment.isRead && (
                        <Badge variant="default" className="text-xs">New</Badge>
                      )}
                    </div>
                    
                    <p className="text-sm text-foreground mb-2">{comment.content}</p>
                    
                    {/* Comment Media */}
                    {comment.mediaUrl && (
                      <div className="mb-3">
                        <Image
                          src={comment.mediaUrl}
                          alt="Comment attachment"
                          width={200}
                          height={200}
                          className="rounded-md max-h-32 object-cover"
                        />
                      </div>
                    )}

                    {/* Comment Actions */}
                    <div className="flex items-center gap-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-auto p-1 text-xs"
                        onClick={() => setSelectedComment(selectedComment?.id === comment.id ? null : comment)}
                      >
                        <Reply className="h-3 w-3 mr-1" />
                        Reply
                      </Button>
                      
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-auto p-1 text-xs"
                        onClick={() => handleLikeComment(comment)}
                      >
                        <Heart className="h-3 w-3 mr-1" />
                        Like {comment.likes && comment.likes > 0 && `(${comment.likes})`}
                      </Button>

                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-auto p-1 text-xs text-muted-foreground hover:text-destructive"
                        onClick={() => handleHideComment(comment)}
                      >
                        <Eye className="h-3 w-3 mr-1" />
                        Hide
                      </Button>
                    </div>

                    {/* Reply Interface */}
                    {selectedComment?.id === comment.id && (
                      <div className="mt-3 p-3 bg-background rounded-md border">
                        <Textarea
                          placeholder="Write your reply..."
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          className="min-h-[80px] mb-2"
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => handleReply(comment)}
                            disabled={!replyText.trim() || isSending}
                          >
                            <Send className="h-3 w-3 mr-1" />
                            {isSending ? "Sending..." : "Send Reply"}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedComment(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Show Replies */}
                    {comment.replies && comment.replies.length > 0 && (
                      <div className="mt-3 pl-4 border-l-2 border-muted">
                        <p className="text-xs text-muted-foreground mb-2">
                          {comment.replies.length} {comment.replies.length === 1 ? "reply" : "replies"}
                        </p>
                        {comment.replies.slice(0, 3).map((reply) => (
                          <div key={reply.id} className="mb-2 last:mb-0">
                            <div className="flex items-center gap-1 mb-1">
                              <span className="font-medium text-xs">{reply.author}</span>
                              <span className="text-xs text-muted-foreground">
                                {formatRelativeTime(new Date(reply.timestamp))}
                              </span>
                            </div>
                            <p className="text-xs text-foreground">{reply.content}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}