export interface Subscription {
  id: string
  name: string
  description: string | null
  price: number
  isActive: boolean
  sortOrder: number
  postLimit: number
  scheduledLimit: number
  accountLimit: number
  createdAt: string
  updatedAt: string
}

export interface Feature {
  id: string
  name: string
  endpoint: string
  description: string | null
  createdAt: string
  updatedAt: string
}

export interface SubscriptionFeature {
  id: string
  subscriptionId: string
  featureId: string
  createdAt: string
}

export interface SubscriptionWithFeatures extends Subscription {
  features: Feature[]
}

export interface SubscriptionEnrollment {
  id: string
  userId: string
  subscriptionId: string
  enrolledAt: string
  expiresAt: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
  subscription?: Subscription
}

export type TicketType =
  | "general"
  | "billing"
  | "technical"
  | "feature_request"
  | "abuse"

export type TicketStatus = "open" | "in_progress" | "resolved" | "closed"

export interface Ticket {
  id: string
  userId: string
  issue: string
  type: TicketType
  status: TicketStatus
  response: string | null
  respondedBy: string | null
  respondedAt: string | null
  createdAt: string
  updatedAt: string
  userName?: string
  userEmail?: string
  responderName?: string
}

export interface TicketAssignment {
  id: string
  ticketId: string
  assignedTo: string
  assignedAt: string
  assigneeName?: string
  assigneeEmail?: string
}

export interface CreateSubscriptionPayload {
  name: string
  description?: string
  price: number
  sortOrder?: number
  postLimit?: number
  scheduledLimit?: number
  accountLimit?: number
  featureIds?: string[]
}

export interface UpdateSubscriptionPayload {
  name?: string
  description?: string
  price?: number
  isActive?: boolean
  sortOrder?: number
  postLimit?: number
  scheduledLimit?: number
  accountLimit?: number
  featureIds?: string[]
}

export interface CreateFeaturePayload {
  name: string
  endpoint: string
  description?: string
}

export interface UpdateFeaturePayload {
  name?: string
  endpoint?: string
  description?: string
}

export interface CreateTicketPayload {
  issue: string
  type?: TicketType
}

export interface UpdateTicketPayload {
  status?: TicketStatus
  response?: string
  type?: TicketType
}

export interface UserPlanResponse {
  plan: {
    id: string
    name: string
    price: number
    postLimit: number
    scheduledLimit: number
    accountLimit: number
  }
  features: string[]
  usage: {
    postsThisMonth: number
    scheduledPosts: number
  }
  expiresAt?: string | null
}
