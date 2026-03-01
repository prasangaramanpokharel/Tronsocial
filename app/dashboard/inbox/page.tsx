"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { MessageSquare, Send, Check, CheckCheck } from "lucide-react"
import { formatRelativeTime } from "@/utils/formatting"
import { Comment, Message, Platform } from "@/types/social"

const mockComments: Comment[] = [
  {
    id: "1",
    platform: "facebook",
    postId: "post_1",
    author: "John Doe",
    authorAvatar: "https://via.placeholder.com/50",
    content: "This is amazing! When will it be available?",
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
    isRead: false,
  },
  {
    id: "2",
    platform: "instagram",
    postId: "post_2",
    author: "Sarah Wilson",
    content: "Love this content! Keep it up!",
    timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000),
    isRead: true,
  },
  {
    id: "3",
    platform: "tiktok",
    postId: "post_3",
    author: "Mike Johnson",
    content: "Can you do a tutorial on this?",
    timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000),
    isRead: false,
  },
]

const mockMessages: Message[] = [
  {
    id: "1",
    platform: "facebook",
    sender: "Jane Smith",
    senderAvatar: "https://via.placeholder.com/50",
    content: "Hi! I'm interested in learning more about your services.",
    timestamp: new Date(Date.now() - 1 * 60 * 60 * 1000),
    isRead: false,
  },
  {
    id: "2",
    platform: "instagram",
    sender: "David Lee",
    content: "When will you restock the blue variant?",
    timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000),
    isRead: true,
  },
]

const platformColors = {
  facebook: "bg-blue-500",
  instagram: "bg-pink-500",
  tiktok: "bg-black dark:bg-white",
  youtube: "bg-red-600",
}

export default function InboxPage() {
  const [activeTab, setActiveTab] = useState<"comments" | "messages">("comments")
  const [selectedItem, setSelectedItem] = useState<Comment | Message | null>(null)
  const [replyText, setReplyText] = useState("")
  const [comments, setComments] = useState(mockComments)
  const [messages, setMessages] = useState(mockMessages)

  const handleReply = () => {
    if (!replyText.trim() || !selectedItem) return
    
    // TODO: Implement actual reply logic
    console.log("Replying with:", replyText)
    
    // Mark as read
    if (activeTab === "comments") {
      setComments(prev =>
        prev.map(c => c.id === selectedItem.id ? { ...c, isRead: true } : c)
      )
    } else {
      setMessages(prev =>
        prev.map(m => m.id === selectedItem.id ? { ...m, isRead: true } : m)
      )
    }
    
    setReplyText("")
  }

  const handleMarkAsRead = (id: string) => {
    if (activeTab === "comments") {
      setComments(prev =>
        prev.map(c => c.id === id ? { ...c, isRead: true } : c)
      )
    } else {
      setMessages(prev =>
        prev.map(m => m.id === id ? { ...m, isRead: true } : m)
      )
    }
  }

  const unreadCount = {
    comments: comments.filter(c => !c.isRead).length,
    messages: messages.filter(m => !m.isRead).length,
  }

  const currentItems = activeTab === "comments" ? comments : messages

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Engagement Inbox</h1>
        <p className="text-muted-foreground mt-1">
          Manage comments and messages from all your social accounts
        </p>
      </div>

      <div className="flex gap-2">
        <Button
          variant={activeTab === "comments" ? "default" : "outline"}
          onClick={() => setActiveTab("comments")}
          className="relative"
        >
          Comments
          {unreadCount.comments > 0 && (
            <Badge className="ml-2 h-5 min-w-5 px-1">
              {unreadCount.comments}
            </Badge>
          )}
        </Button>
        <Button
          variant={activeTab === "messages" ? "default" : "outline"}
          onClick={() => setActiveTab("messages")}
          className="relative"
        >
          Messages
          {unreadCount.messages > 0 && (
            <Badge className="ml-2 h-5 min-w-5 px-1">
              {unreadCount.messages}
            </Badge>
          )}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* List */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>
                {activeTab === "comments" ? "Comments" : "Messages"}
              </CardTitle>
              <CardDescription>
                {currentItems.length} total · {activeTab === "comments" ? unreadCount.comments : unreadCount.messages} unread
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {currentItems.map(item => {
                  const isComment = "postId" in item
                  const isSelected = selectedItem?.id === item.id
                  
                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedItem(item)}
                      className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-all ${
                        isSelected
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/50"
                      } ${!item.isRead ? "bg-accent/50" : ""}`}
                    >
                      <div className="relative">
                        {isComment ? (
                          <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                            <MessageSquare className="h-5 w-5 text-muted-foreground" />
                          </div>
                        ) : (
                          <div className="h-10 w-10 rounded-full bg-primary" />
                        )}
                        <div className={`absolute -bottom-1 -right-1 h-4 w-4 rounded-full ${platformColors[item.platform]} border-2 border-background`} />
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-medium text-sm">
                            {isComment ? (item as Comment).author : (item as Message).sender}
                          </p>
                          {!item.isRead && (
                            <Badge variant="secondary" className="h-5">
                              New
                            </Badge>
                          )}
                          <span className="text-xs text-muted-foreground ml-auto">
                            {formatRelativeTime(item.timestamp)}
                          </span>
                        </div>
                        
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {item.content}
                        </p>
                        
                        <div className="flex items-center gap-2 mt-2">
                          <Badge variant="outline" className="text-xs capitalize">
                            {item.platform}
                          </Badge>
                          {isComment && (
                            <span className="text-xs text-muted-foreground">
                              Post #{(item as Comment).postId}
                            </span>
                          )}
                        </div>
                      </div>
                      
                      {item.isRead ? (
                        <CheckCheck className="h-4 w-4 text-primary shrink-0" />
                      ) : (
                        <Check className="h-4 w-4 text-muted-foreground shrink-0" />
                      )}
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Reply Panel */}
        <div>
          <Card className="sticky top-6">
            <CardHeader>
              <CardTitle>Reply</CardTitle>
              <CardDescription>
                {selectedItem ? "Respond to this item" : "Select an item to reply"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {selectedItem ? (
                <div className="space-y-4">
                  <div className="p-3 rounded-lg bg-muted">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="h-8 w-8 rounded-full bg-primary" />
                      <div>
                        <p className="text-sm font-medium">
                          {"postId" in selectedItem 
                            ? (selectedItem as Comment).author 
                            : (selectedItem as Message).sender}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatRelativeTime(selectedItem.timestamp)}
                        </p>
                      </div>
                    </div>
                    <p className="text-sm">{selectedItem.content}</p>
                  </div>

                  <div>
                    <Textarea
                      placeholder="Write your reply..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      className="min-h-[120px] resize-none"
                    />
                  </div>

                  <div className="space-y-2">
                    <Button
                      onClick={handleReply}
                      disabled={!replyText.trim()}
                      className="w-full"
                    >
                      <Send className="mr-2 h-4 w-4" />
                      Send Reply
                    </Button>
                    
                    {!selectedItem.isRead && (
                      <Button
                        variant="outline"
                        onClick={() => handleMarkAsRead(selectedItem.id)}
                        className="w-full"
                      >
                        <CheckCheck className="mr-2 h-4 w-4" />
                        Mark as Read
                      </Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <MessageSquare className="h-12 w-12 text-muted-foreground mb-3" />
                  <p className="text-sm text-muted-foreground">
                    Select a comment or message to reply
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
