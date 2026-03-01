"use client"

import { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from "lucide-react"
import { PostData, Platform } from "@/types/social"
import { formatDate } from "@/utils/formatting"

const mockPosts: PostData[] = [
  {
    id: "1",
    platform: "facebook",
    accountIds: ["fb_page_123"],
    content: "Exciting news coming soon! Stay tuned.",
    scheduledAt: new Date(2026, 1, 20, 10, 0),
    status: "scheduled",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "2",
    platform: "instagram",
    accountIds: ["ig_account_456"],
    content: "Check out our latest products! Link in bio.",
    scheduledAt: new Date(2026, 1, 20, 15, 30),
    status: "scheduled",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "3",
    platform: "tiktok",
    accountIds: ["tt_account_789"],
    content: "Behind the scenes of our creative process",
    scheduledAt: new Date(2026, 1, 21, 12, 0),
    status: "scheduled",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "4",
    platform: "facebook",
    accountIds: ["fb_page_123"],
    content: "Join our webinar tomorrow at 2 PM!",
    scheduledAt: new Date(2026, 1, 22, 9, 0),
    status: "scheduled",
    createdAt: new Date(),
    updatedAt: new Date(),
  },
]

const platformColors = {
  facebook: "bg-blue-500 border-blue-500 text-blue-600",
  instagram: "bg-pink-500 border-pink-500 text-pink-600",
  tiktok: "bg-black border-black text-black dark:bg-white dark:border-white",
  youtube: "bg-red-600 border-red-600 text-red-600",
}

export default function SchedulePage() {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [view, setView] = useState<"calendar" | "timeline">("calendar")

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear()
    const month = date.getMonth()
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const daysInMonth = lastDay.getDate()
    const startingDayOfWeek = firstDay.getDay()

    return { daysInMonth, startingDayOfWeek, year, month }
  }

  const getPostsForDate = (date: Date) => {
    return mockPosts.filter(post => {
      if (!post.scheduledAt) return false
      const postDate = new Date(post.scheduledAt)
      return (
        postDate.getDate() === date.getDate() &&
        postDate.getMonth() === date.getMonth() &&
        postDate.getFullYear() === date.getFullYear()
      )
    })
  }

  const { daysInMonth, startingDayOfWeek, year, month } = getDaysInMonth(currentDate)

  const previousMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1))
  }

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1))
  }

  const today = () => {
    setCurrentDate(new Date())
  }

  const renderCalendarView = () => {
    const days = []
    const totalCells = startingDayOfWeek + daysInMonth

    // Add empty cells for days before the month starts
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(
        <div key={`empty-${i}`} className="min-h-[120px] bg-muted/20" />
      )
    }

    // Add cells for each day of the month
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day)
      const posts = getPostsForDate(date)
      const isToday =
        date.getDate() === new Date().getDate() &&
        date.getMonth() === new Date().getMonth() &&
        date.getFullYear() === new Date().getFullYear()

      days.push(
        <div
          key={day}
          className={`min-h-[120px] border p-2 ${
            isToday ? "bg-primary/5 border-primary" : "bg-card"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className={`text-sm font-medium ${isToday ? "text-primary" : ""}`}>
              {day}
            </span>
            {posts.length > 0 && (
              <Badge variant="secondary" className="h-5 text-xs">
                {posts.length}
              </Badge>
            )}
          </div>
          
          <div className="space-y-1">
            {posts.slice(0, 2).map(post => (
              <div
                key={post.id}
                className={`text-xs p-1 rounded border-l-2 ${platformColors[post.platform]} bg-card`}
              >
                <p className="truncate">{post.content}</p>
                <p className="text-muted-foreground">
                  {post.scheduledAt?.toLocaleTimeString([], { 
                    hour: '2-digit', 
                    minute: '2-digit' 
                  })}
                </p>
              </div>
            ))}
            {posts.length > 2 && (
              <p className="text-xs text-muted-foreground">
                +{posts.length - 2} more
              </p>
            )}
          </div>
        </div>
      )
    }

    return days
  }

  const renderTimelineView = () => {
    const sortedPosts = [...mockPosts].sort((a, b) => 
      (a.scheduledAt?.getTime() || 0) - (b.scheduledAt?.getTime() || 0)
    )

    return (
      <div className="space-y-4">
        {sortedPosts.map(post => (
          <Card key={post.id}>
            <CardContent className="flex items-start gap-4 p-4">
              <div className={`h-12 w-12 rounded-lg ${platformColors[post.platform].split(' ')[0]} flex items-center justify-center shrink-0`}>
                <span className="text-white text-xs font-bold uppercase">
                  {post.platform.slice(0, 2)}
                </span>
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="secondary">{post.status}</Badge>
                  <span className="text-xs text-muted-foreground capitalize">
                    {post.platform}
                  </span>
                </div>
                <p className="text-sm mb-2">{post.content}</p>
                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  <span>
                    {formatDate(post.scheduledAt!, "MMM dd, yyyy")}
                  </span>
                  <span>
                    {post.scheduledAt?.toLocaleTimeString([], { 
                      hour: '2-digit', 
                      minute: '2-digit' 
                    })}
                  </span>
                </div>
              </div>
              
              <div className="flex gap-2">
                <Button variant="outline" size="sm">
                  Edit
                </Button>
                <Button variant="outline" size="sm">
                  Delete
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Schedule</h1>
          <p className="text-muted-foreground mt-1">
            View and manage your scheduled posts
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            variant={view === "calendar" ? "default" : "outline"}
            onClick={() => setView("calendar")}
          >
            Calendar
          </Button>
          <Button
            variant={view === "timeline" ? "default" : "outline"}
            onClick={() => setView("timeline")}
          >
            Timeline
          </Button>
        </div>
      </div>

      {view === "calendar" ? (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>
                {new Date(year, month).toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                })}
              </CardTitle>
              
              <div className="flex gap-2">
                <Button variant="outline" size="icon" onClick={previousMonth}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" onClick={today}>
                  Today
                </Button>
                <Button variant="outline" size="icon" onClick={nextMonth}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          
          <CardContent>
            <div className="grid grid-cols-7 gap-px bg-border">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
                <div
                  key={day}
                  className="bg-muted p-2 text-center text-sm font-medium"
                >
                  {day}
                </div>
              ))}
              
              {renderCalendarView()}
            </div>
          </CardContent>
        </Card>
      ) : (
        <div>
          {renderTimelineView()}
        </div>
      )}
    </div>
  )
}
