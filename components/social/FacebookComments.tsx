"use client"

import { useState, useEffect, useCallback } from "react"
import Image from "next/image"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { 
  MessageSquare, Send, Heart, Reply, MoreHorizontal, Eye, Trash2,
  User, Clock, Filter, Search, RefreshCw, Facebook, ThumbsUp, 
  MessageCircle, Share, Flag, EyeOff
} from "lucide-react"
import { formatRelativeTime } from "@/utils/formatting"
import { Comment } from "@/types/social"
import { PlatformIcon } from "@/components/icons/platform-icons"

interface FacebookComment extends Comment {
  // Facebook-specific fields
  likes?: number
  replies?: FacebookComment[]
  parentId?: string
  canReply?: boolean
  canHide?: boolean
  canDelete?: boolean
  isHidden?: boolean
  reactions?: Array<{
    type: 'LIKE' | 'LOVE' | 'HAHA' | 'WOW' | 'SAD' | 'ANGRY'
    count: number
  }>
}

interface FacebookCommentsProps {
  accountId: string
  postId?: string // Optional - for specific post comments
}

export function FacebookComments({ accountId, postId }: FacebookCommentsProps) {
  const [comments, setComments] = useState<FacebookComment[]>([])
  const [selectedComment, setSelectedComment] = useState<FacebookComment | null>(null)
  const [replyText, setReplyText] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [filterStatus, setFilterStatus] = useState<"all" | "unread" | "replied" | "hidden">("all")
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchComments = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    
    try {
      const endpoint = postId 
        ? `/api/v1/posts/comments?postId=${postId}`
        : `/api/v1/inbox?platform=facebook&accountId=${accountId}`
      
      const response = await fetch(endpoint, { credentials: 'include' })
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `Failed to fetch comments (${response.status})`)
      }
      
      const data = await response.json()
      const fetchedComments = postId ? data.comments : data.comments || []
      
      // Filter only Facebook comments for this account
      const facebookComments = fetchedComments.filter(
        (comment: Comment) => 
          comment.platform === 'facebook' && 
          comment.accountId === accountId
      )
      
      setComments(facebookComments)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load comments')
    } finally {
      setIsLoading(false)
    }
  }, [accountId, postId])

  useEffect(() => {
    fetchComments()
  }, [fetchComments])

  const handleReply = async () => {
    if (!selectedComment || !replyText.trim()) return
    
    setIsSending(true)
    try {
      const response = await fetch('/api/v1/inbox/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          accountId: selectedComment.accountId,
          type: 'comment',
          targetId: selectedComment.id,
          content: replyText,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || 'Failed to send reply')
      }

      // Update comment as read and add optimistic reply
      setComments(prev => prev.map(comment => {
        if (comment.id === selectedComment.id) {
          return {
            ...comment,
            isRead: true,
            replies: [
              ...(comment.replies || []),
              {
                id: `temp-${Date.now()}`,
                accountId: selectedComment.accountId,
                platform: 'facebook' as const,
                postId: selectedComment.postId,
                author: 'You',
                content: replyText,
                timestamp: new Date(),
                isRead: true,
                parentId: selectedComment.id,
              }
            ]
          }
        }
        return comment
      }))

      setReplyText("")
      setSelectedComment(null)
      
       // Refresh comments to get the actual reply from server
       setTimeout(fetchComments, 1000)
     } catch (err) {
       setError(err instanceof Error ? err.message : 'Failed to send reply')
    } finally {
      setIsSending(false)
    }
  }

  const handleHideComment = async (comment: FacebookComment) => {
    try {
      const response = await fetch('/api/v1/facebook/comments/hide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          accountId: comment.accountId,
          commentId: comment.id,
          hide: !comment.isHidden
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to toggle comment visibility')
      }

      setComments(prev => prev.map(c => 
        c.id === comment.id 
          ? { ...c, isHidden: !c.isHidden }
          : c
       ))
     } catch (err) {
       setError(err instanceof Error ? err.message : 'Failed to toggle comment visibility')
    }
  }

  const filteredComments = comments.filter(comment => {
    // Filter by search query
    if (searchQuery) {
      const matchesSearch = 
        comment.author.toLowerCase().includes(searchQuery.toLowerCase()) ||
        comment.content.toLowerCase().includes(searchQuery.toLowerCase())
      if (!matchesSearch) return false
    }

    // Filter by status
    switch (filterStatus) {
      case 'unread':
        return !comment.isRead
      case 'replied':
        return comment.replies && comment.replies.length > 0
      case 'hidden':
        return comment.isHidden
      case 'all':
      default:
        return !comment.isHidden // Don't show hidden by default in 'all'
    }
  })

  const unreadCount = comments.filter(c => !c.isRead && !c.isHidden).length
  const repliedCount = comments.filter(c => c.replies && c.replies.length > 0).length
  const hiddenCount = comments.filter(c => c.isHidden).length

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PlatformIcon platform="facebook" size={20} />
            Facebook Comments
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex space-x-3 p-4 border rounded-lg animate-pulse">
                <div className="w-10 h-10 bg-gray-200 rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-1/4" />
                  <div className="h-4 bg-gray-200 rounded w-3/4" />
                  <div className="h-3 bg-gray-200 rounded w-1/3" />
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
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <PlatformIcon platform="facebook" size={20} />
            Facebook Comments
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <MessageSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500 mb-4">{error}</p>
            <Button onClick={fetchComments} variant="outline">
              <RefreshCw className="h-4 w-4 mr-2" />
              Try Again
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <PlatformIcon platform="facebook" size={20} />
                Facebook Comments
              </CardTitle>
              <CardDescription>
                Manage comments from your Facebook {postId ? 'post' : 'posts'}
              </CardDescription>
            </div>
            <Button onClick={fetchComments} variant="outline" size="sm">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4 mb-6">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="Search comments or authors..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant={filterStatus === "all" ? "default" : "outline"}
                size="sm"
                onClick={() => setFilterStatus("all")}
                className="flex items-center gap-2"
              >
                All
                <Badge variant="secondary" className="text-xs">
                  {comments.filter(c => !c.isHidden).length}
                </Badge>
              </Button>
              <Button
                variant={filterStatus === "unread" ? "default" : "outline"}
                size="sm"
                onClick={() => setFilterStatus("unread")}
                className="flex items-center gap-2"
              >
                Unread
                {unreadCount > 0 && (
                  <Badge variant="destructive" className="text-xs">
                    {unreadCount}
                  </Badge>
                )}
              </Button>
              <Button
                variant={filterStatus === "replied" ? "default" : "outline"}
                size="sm"
                onClick={() => setFilterStatus("replied")}
                className="flex items-center gap-2"
              >
                Replied
                <Badge variant="outline" className="text-xs">
                  {repliedCount}
                </Badge>
              </Button>
              <Button
                variant={filterStatus === "hidden" ? "default" : "outline"}
                size="sm"
                onClick={() => setFilterStatus("hidden")}
                className="flex items-center gap-2"
              >
                Hidden
                <Badge variant="secondary" className="text-xs">
                  {hiddenCount}
                </Badge>
              </Button>
            </div>
          </div>

          {filteredComments.length === 0 ? (
                <div className="text-center py-12">
                  <MessageSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">
                    {filterStatus === 'all' ? 'No comments yet' : `No ${filterStatus} comments`}
                  </h3>
                  <p className="text-gray-500">
                    {filterStatus === 'all' 
                      ? 'Comments from your Facebook posts will appear here.' 
                      : `No ${filterStatus} comments to display.`
                    }
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredComments.map((comment) => (
                    <Card key={comment.id} className={`transition-all ${!comment.isRead ? 'ring-2 ring-blue-200' : ''} ${comment.isHidden ? 'opacity-50' : ''}`}>
                      <CardContent className="p-4">
                        <div className="flex space-x-3">
                          <div className="flex-shrink-0">
                            {comment.authorAvatar ? (
                              <Image
                                src={comment.authorAvatar}
                                alt={comment.author}
                                width={40}
                                height={40}
                                className="rounded-full"
                              />
                            ) : (
                              <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
                                <User className="h-5 w-5 text-gray-500" />
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center space-x-2">
                                <h4 className="font-semibold text-gray-900">{comment.author}</h4>
                                {!comment.isRead && (
                                  <Badge variant="destructive" className="text-xs">New</Badge>
                                )}
                                {comment.isHidden && (
                                  <Badge variant="outline" className="text-xs">Hidden</Badge>
                                )}
                              </div>
                              <div className="flex items-center space-x-1 text-sm text-gray-500">
                                <Clock className="h-3 w-3" />
                                <span>{formatRelativeTime(comment.timestamp)}</span>
                              </div>
                            </div>
                            
                            <p className="text-gray-800 mb-3 whitespace-pre-wrap">{comment.content}</p>
                            
                            {comment.postContent && (
                              <div className="bg-gray-50 rounded p-2 mb-3 text-sm text-gray-600">
                                <strong>Post:</strong> {comment.postContent.substring(0, 100)}...
                              </div>
                            )}

                            {comment.reactions && comment.reactions.length > 0 && (
                              <div className="flex items-center space-x-1 mb-3">
                                {comment.reactions.map((reaction, index) => (
                                  <div key={index} className="flex items-center space-x-1 bg-gray-100 rounded-full px-2 py-1 text-xs">
                                    <span>{getReactionEmoji(reaction.type)}</span>
                                    <span>{reaction.count}</span>
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="flex items-center justify-between">
                              <div className="flex items-center space-x-4 text-sm">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setSelectedComment(selectedComment?.id === comment.id ? null : comment)}
                                  className="flex items-center space-x-1"
                                >
                                  <Reply className="h-4 w-4" />
                                  <span>Reply</span>
                                </Button>

                                {comment.canHide && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleHideComment(comment)}
                                    className="flex items-center space-x-1"
                                  >
                                    {comment.isHidden ? (
                                      <>
                                        <Eye className="h-4 w-4" />
                                        <span>Show</span>
                                      </>
                                    ) : (
                                      <>
                                        <EyeOff className="h-4 w-4" />
                                        <span>Hide</span>
                                      </>
                                    )}
                                  </Button>
                                )}
                              </div>

                              {(comment.likes || 0) > 0 && (
                                <div className="flex items-center space-x-1 text-sm text-gray-500">
                                  <ThumbsUp className="h-3 w-3" />
                                  <span>{comment.likes}</span>
                                </div>
                              )}
                            </div>

                            {comment.replies && comment.replies.length > 0 && (
                              <div className="mt-4 pl-4 border-l-2 border-gray-200">
                                <div className="space-y-3">
                                  {comment.replies.map((reply) => (
                                    <div key={reply.id} className="flex space-x-2">
                                      <div className="flex-shrink-0">
                                        {reply.authorAvatar ? (
                                          <Image
                                            src={reply.authorAvatar}
                                            alt={reply.author}
                                            width={32}
                                            height={32}
                                            className="rounded-full"
                                          />
                                        ) : (
                                          <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center">
                                            <User className="h-4 w-4 text-gray-500" />
                                          </div>
                                        )}
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center space-x-2 mb-1">
                                          <h5 className="font-medium text-sm text-gray-900">{reply.author}</h5>
                                          <span className="text-xs text-gray-500">
                                            {formatRelativeTime(reply.timestamp)}
                                          </span>
                                        </div>
                                        <p className="text-sm text-gray-800">{reply.content}</p>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {selectedComment?.id === comment.id && (
                              <div className="mt-4 space-y-3">
                                <Textarea
                                  placeholder="Write your reply..."
                                  value={replyText}
                                  onChange={(e) => setReplyText(e.target.value)}
                                  className="min-h-[80px]"
                                />
                                <div className="flex items-center justify-end space-x-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => {
                                      setSelectedComment(null)
                                      setReplyText("")
                                    }}
                                  >
                                    Cancel
                                  </Button>
                                  <Button
                                    size="sm"
                                    onClick={handleReply}
                                    disabled={!replyText.trim() || isSending}
                                    className="flex items-center space-x-1"
                                  >
                                    <Send className="h-4 w-4" />
                                    <span>{isSending ? 'Sending...' : 'Send Reply'}</span>
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                         </div>
                       </CardContent>
                     </Card>
                   ))}
                 </div>
               )}
        </CardContent>
      </Card>
    </div>
  )
}

function getReactionEmoji(type: string): string {
  switch (type) {
    case 'LIKE': return '👍'
    case 'LOVE': return '❤️'
    case 'HAHA': return '😆'
    case 'WOW': return '😮'
    case 'SAD': return '😢'
    case 'ANGRY': return '😠'
    default: return '👍'
  }
}