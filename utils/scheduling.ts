import { PostData } from "@/types/social"

export interface ScheduleOptions {
  timezone?: string
  allowPastDates?: boolean
}

export function isValidScheduleDate(date: Date, options: ScheduleOptions = {}): boolean {
  const { allowPastDates = false } = options
  const now = new Date()
  if (!allowPastDates && date < now) {
    return false
  }
  return true
}

export function getNextAvailableSlot(currentSlots: Date[]): Date {
  const now = new Date()
  const nextHour = new Date(now)
  nextHour.setHours(nextHour.getHours() + 1, 0, 0, 0)

  const isSlotTaken = (slot: Date) => {
    return currentSlots.some(s =>
      Math.abs(s.getTime() - slot.getTime()) < 5 * 60 * 1000
    )
  }

  let candidateSlot = nextHour
  while (isSlotTaken(candidateSlot)) {
    candidateSlot = new Date(candidateSlot.getTime() + 30 * 60 * 1000)
  }

  return candidateSlot
}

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

export function getOptimalPostingTimes(): Date[] {
  const now = new Date()
  const optimal: Date[] = []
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

export function canEditPost(post: PostData): boolean {
  if (post.status === "published") {
    return false
  }

  if (post.status === "scheduled" && post.scheduledAt) {
    const now = new Date()
    const scheduledTime = new Date(post.scheduledAt)
    const timeUntilPost = scheduledTime.getTime() - now.getTime()
    return timeUntilPost > 5 * 60 * 1000
  }

  return true
}

export function generatePostingQueue(posts: PostData[]): PostData[] {
  const now = new Date()

  return posts
    .filter(post => post.status === "scheduled" && post.scheduledAt)
    .filter(post => new Date(post.scheduledAt!) > now)
    .sort((a, b) =>
      new Date(a.scheduledAt!).getTime() - new Date(b.scheduledAt!).getTime()
    )
}
