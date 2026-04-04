"use client"

import { useState, useEffect, useCallback } from "react"
import { useParams, useRouter } from "next/navigation"
import Image from "next/image"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { MessageSquare, Send, CheckCheck, RefreshCw, AlertCircle, ArrowLeft, Clock } from "lucide-react"
import { formatRelativeTime } from "@/utils/formatting"
import { Comment } from "@/types/social"
import { PlatformIcon } from "@/components/icons/platform-icons"

interface PostData {
  id: string
  externalId: string
  content: string
  platform: string
  status: string
  accounts: string[]
}

interface PostCommentsData {
  post: PostData
  comments: Comment[]
  totalComments: number
}

export default function PostCommentsPage() {
  const params = useParams()
  const router = useRouter()
  const postId = params?.postId as string

  const [data, setData] = useState<PostCommentsData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedComment, setSelectedComment] = useState<Comment | null>(null)
  const [replyText, setReplyText] = useState("")
  const [isSending, setIsSending] = useState(false)
  const [replyError, setReplyError] = useState<string | null>(null)
  const [replySuccess, setReplySuccess] = useState(false)

   const fetchPostComments = useCallback(async () => {
     if (!postId) return

     setIsLoading(true)
     setError(null)
     try {
       const res = await fetch(`/api/v1/posts/comments?postId=${postId}`, {
         credentials: "include"
       })
       
       if (!res.ok) {
         const errorData = await res.json().catch(() => ({}))
         throw new Error(errorData.error || `Request failed (${res.status})`)
       }
       
       const responseData = await res.json() as PostCommentsData
       setData({
         ...responseData,
         comments: responseData.comments.map((c) => ({
           ...c,
           timestamp: new Date(c.timestamp)
         }))
       })
     } catch (err: unknown) {
       setError(err instanceof Error ? err.message : "Failed to load post comments")
     } finally {
       setIsLoading(false)
     }
   }, [postId])

   useEffect(() => {
     if (postId) {
       fetchPostComments()
     }
   }, [postId, fetchPostComments])

  const handleReply = async () => {
    if (!replyText.trim()) return
    if (!selectedComment) return
    setIsSending(true)
    setReplyError(null)
    setReplySuccess(false)

    const body = {
      accountId: selectedComment.accountId,
      type: "comment",
      targetId: selectedComment.id,
      content: replyText,
    }

    try {
      const res = await fetch("/api/v1/inbox/reply", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        const resBody = await res.json().catch(() => ({}))
        const msg: string = resBody.message || `Failed to send reply (${res.status})`
        throw new Error(msg)
      }
      setReplyText("")
      setReplySuccess(true)
      setTimeout(() => setReplySuccess(false), 3000)
      // Refresh comments after reply
      fetchPostComments()
    } catch (err: unknown) {
      setReplyError(err instanceof Error ? err.message : "Failed to send reply")
    } finally {
      setIsSending(false)
    }
  }

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => router.back()}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <div>
              <div className="h-6 w-48 bg-muted animate-pulse rounded" />
              <div className="h-4 w-64 bg-muted animate-pulse rounded mt-1" />
            </div>
          </div>
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-24 rounded-lg border bg-muted animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => router.back()}>
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
            <h1 className="text-2xl font-bold tracking-tight">Post Comments</h1>
          </div>
          
          <div className="flex items-center gap-2 rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error || "Post not found"}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Post Comments</h1>
            <p className="text-muted-foreground">
              Manage comments for this {data.post.platform} post
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={fetchPostComments} className="ml-auto">
            <RefreshCw className="mr-2 h-4 w-4" />
            Refresh
          </Button>
        </div>

        {/* Post Preview */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <PlatformIcon platform={data.post.platform} size={40} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="outline" className="capitalize">
                    {data.post.platform}
                  </Badge>
                  <Badge variant={data.post.status === 'published' ? 'default' : 'secondary'}>
                    {data.post.status}
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    {data.totalComments} {data.totalComments === 1 ? 'comment' : 'comments'}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground line-clamp-3">
                  {data.post.content}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle>Comments ({data.totalComments})</CardTitle>
                <CardDescription>
                  Comments and replies from {data.post.platform}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {data.comments.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <MessageSquare className="h-12 w-12 text-muted-foreground mb-3" />
                    <p className="text-sm font-medium mb-1">No comments yet</p>
                    <p className="text-xs text-muted-foreground">
                      Comments on this post will appear here
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {data.comments.map((comment) => {
                      const isSelected = selectedComment?.id === comment.id

                      return (
                        <div
                          key={comment.id}
                          onClick={() => setSelectedComment(comment)}
                          className={`p-4 rounded-lg border cursor-pointer transition-all ${
                            isSelected
                              ? "border-primary bg-primary/5"
                              : "border-border hover:border-primary/50"
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center overflow-hidden">
                              {comment.authorAvatar ? (
                                <Image
                                  src={comment.authorAvatar}
                                  alt="avatar"
                                  width={40}
                                  height={40}
                                  unoptimized
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <MessageSquare className="h-5 w-5 text-muted-foreground" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <p className="font-medium text-sm">
                                  {comment.author}
                                </p>
                                <span className="text-xs text-muted-foreground">
                                  {formatRelativeTime(comment.timestamp)}
                                </span>
                              </div>
                              <p className="text-sm text-muted-foreground">
                                {comment.content}
                              </p>
                            </div>
                            <PlatformIcon platform={comment.platform} size={16} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div>
            <Card className="sticky top-6">
              <CardHeader>
                <CardTitle>Reply</CardTitle>
                <CardDescription>
                  {selectedComment ? "Respond to this comment" : "Select a comment to reply"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {selectedComment ? (
                  <div className="space-y-4">
                    <div className="p-3 rounded-lg bg-muted">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="h-8 w-8 rounded-full bg-primary/20 flex items-center justify-center overflow-hidden">
                          {selectedComment.authorAvatar ? (
                            <Image 
                              src={selectedComment.authorAvatar} 
                              alt="avatar" 
                              width={32} 
                              height={32} 
                              unoptimized 
                              className="h-full w-full object-cover" 
                            />
                          ) : (
                            <MessageSquare className="h-4 w-4 text-muted-foreground" />
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-medium">{selectedComment.author}</p>
                          <div className="flex items-center gap-1">
                            <PlatformIcon platform={selectedComment.platform} size={12} />
                            <p className="text-xs text-muted-foreground capitalize">
                              {selectedComment.platform} · {formatRelativeTime(selectedComment.timestamp)}
                            </p>
                          </div>
                        </div>
                      </div>
                      <p className="text-sm">{selectedComment.content}</p>
                    </div>

                    {replySuccess && (
                      <div className="rounded-md bg-green-500/10 border border-green-500/20 p-3 text-sm text-green-600 flex items-center gap-2">
                        <CheckCheck className="h-4 w-4" />
                        Reply sent successfully
                      </div>
                    )}

                    {replyError && (
                      <div className="rounded-md bg-destructive/10 border border-destructive/20 p-3 text-sm text-destructive flex items-center gap-2">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        {replyError}
                      </div>
                    )}

                    <div>
                      <Textarea
                        placeholder="Write your reply..."
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        className="min-h-[120px] resize-none"
                      />
                    </div>

                    <Button
                      onClick={handleReply}
                      disabled={!replyText.trim() || isSending}
                      className="w-full"
                    >
                      {isSending ? (
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="mr-2 h-4 w-4" />
                      )}
                      {isSending ? "Sending..." : "Send Reply"}
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <MessageSquare className="h-12 w-12 text-muted-foreground mb-3" />
                    <p className="text-sm text-muted-foreground">
                      Select a comment to reply
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}