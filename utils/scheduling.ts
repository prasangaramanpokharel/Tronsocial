import { PostData, PostStatus } from "@/types/social"

export interface ScheduleOptions {
  timezone?: string
  allowPastDates?: boolean
}

/**
 * Validate if a date is valid for scheduling
 */
export function isValidScheduleDate(date: Date, options: ScheduleOptions = {}): boolean {
  const { allowPastDates = false } = options
  
  const now = new Date()
  
  if (!allowPastDates && date < now) {
    return false
  }
  
  return true
}

/**
 * Get the next available slot for posting
 */
export function getNextAvailableSlot(currentSlots: Date[]): Date {
  const now = new Date()
  const nextHour = new Date(now)
  nextHour.setHours(nextHour.getHours() + 1, 0, 0, 0)
  
  // Check if slot is taken
  const isSlotTaken = (slot: Date) => {
    return currentSlots.some(s => 
      Math.abs(s.getTime() - slot.getTime()) < 5 * 60 * 1000 // Within 5 minutes
    )
  }
  
  let candidateSlot = nextHour
  while (isSlotTaken(candidateSlot)) {
    candidateSlot = new Date(candidateSlot.getTime() + 30 * 60 * 1000) // Add 30 minutes
  }
  
  return candidateSlot
}

/**
 * Group posts by date
 */
export function groupPostsByDate(posts: PostData[]): Map<string, PostData[]> {
  const grouped = new Map<string, PostData[]>()
  
  posts.forEach(post => {
    const date = post.scheduledAt || post.createdAt
    const dateKey = new Date(date).toISOString().split('T')[0]
    
    if (!grouped.has(dateKey)) {
      grouped.set(dateKey, [])
    }
    
    grouped.get(dateKey)!.push(post)
  })
  
  return grouped
}

/**
 * Calculate optimal posting times based on historical data
 */
export function getOptimalPostingTimes(): Date[] {
  // Mock implementation - in production, this would analyze historical engagement
  const now = new Date()
  const optimal: Date[] = []
  
  // Common optimal times: 9 AM, 12 PM, 6 PM
  const hours = [9, 12, 18]
  
  hours.forEach(hour => {
    const date = new Date(now)
    date.setHours(hour, 0, 0, 0)
    
    if (date > now) {
      optimal.push(date)
    }
  })
  
  return optimal
}

/**
 * Check if post can be edited
 */
export function canEditPost(post: PostData): boolean {
  if (post.status === "published") {
    return false
  }
  
  if (post.status === "scheduled" && post.scheduledAt) {
    const now = new Date()
    const scheduledTime = new Date(post.scheduledAt)
    const timeUntilPost = scheduledTime.getTime() - now.getTime()
    
    // Can't edit if less than 5 minutes until scheduled time
    return timeUntilPost > 5 * 60 * 1000
  }
  
  return true
}

/**
 * Generate posting queue based on schedule
 */
export function generatePostingQueue(posts: PostData[]): PostData[] {
  const now = new Date()
  
  return posts
    .filter(post => post.status === "scheduled" && post.scheduledAt)
    .filter(post => new Date(post.scheduledAt!) > now)
    .sort((a, b) => 
      new Date(a.scheduledAt!).getTime() - new Date(b.scheduledAt!).getTime()
    )
}
