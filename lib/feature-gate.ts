/**
 * Server-side feature-gate helpers.
 *
 * Every function accepts a userId (UUID string from the JWT payload.sub).
 * When a user has no enrollment they fall back to the Free plan limits/features
 * derived directly from the subscriptions table so the gate still works even
 * before any enrollment record exists.
 */

import { query, queryOne } from "@/lib/db"

// ── Types ─────────────────────────────────────────────────────────────────────

interface PlanRow {
  id: string
  name: string
  price: number
  postLimit: number
  scheduledLimit: number
  accountLimit: number
}

interface UserPlanData {
  plan: PlanRow
  features: string[]  // array of endpoint keys
}

// ── Internal: resolve user's active plan ─────────────────────────────────────

async function resolveUserPlan(userId: string): Promise<UserPlanData> {
  // Try to get enrolled plan
  const enrolled = await queryOne<PlanRow>(
    `SELECT s.id, s.name, s.price,
            s.post_limit AS "postLimit",
            s.scheduled_limit AS "scheduledLimit",
            s.account_limit AS "accountLimit"
     FROM subscription_enrollments se
     JOIN subscriptions s ON s.id = se.subscription_id
     WHERE se.user_id = $1 AND se.is_active = TRUE
     LIMIT 1`,
    [userId]
  )

  // Fall back to Free plan if no enrollment
  const plan =
    enrolled ??
    (await queryOne<PlanRow>(
      `SELECT id, name, price,
              post_limit AS "postLimit",
              scheduled_limit AS "scheduledLimit",
              account_limit AS "accountLimit"
       FROM subscriptions
       WHERE name = 'Free' AND is_active = TRUE
       LIMIT 1`
    ))

  if (!plan) {
    // No Free plan in DB — return hard-coded minimal defaults
    return {
      plan: {
        id: "",
        name: "Free",
        price: 0,
        postLimit: 5,
        scheduledLimit: 0,
        accountLimit: 1,
      },
      features: ["post:publish"],
    }
  }

  const featureRows = await query<{ endpoint: string }>(
    `SELECT f.endpoint
     FROM subscription_features sf
     JOIN features f ON f.id = sf.feature_id
     WHERE sf.subscription_id = $1`,
    [plan.id]
  )

  return {
    plan,
    features: featureRows.map((r) => r.endpoint),
  }
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Returns the user's active plan details + feature endpoints list.
 */
export async function getUserPlan(userId: string): Promise<UserPlanData> {
  return resolveUserPlan(userId)
}

/**
 * Returns true if the user's plan includes the given feature endpoint key.
 * e.g. hasFeature(userId, "post:schedule")
 */
export async function hasFeature(userId: string, endpoint: string): Promise<boolean> {
  const { features } = await resolveUserPlan(userId)
  return features.includes(endpoint)
}

/**
 * Checks whether the user is allowed to create another post this month.
 * Counts all non-draft posts created in the current calendar month.
 */
export async function checkPostLimit(userId: string): Promise<{
  allowed: boolean
  used: number
  limit: number
  planName: string
}> {
  const { plan } = await resolveUserPlan(userId)

  const row = await queryOne<{ count: string }>(
    `SELECT COUNT(*)::TEXT AS count
     FROM posts
     WHERE user_id = $1
       AND status != 'draft'
       AND DATE_TRUNC('month', created_at) = DATE_TRUNC('month', NOW())`,
    [userId]
  )

  const used = parseInt(row?.count ?? "0", 10)

  return {
    allowed: used < plan.postLimit,
    used,
    limit: plan.postLimit,
    planName: plan.name,
  }
}

/**
 * Counts scheduled posts (status = 'scheduled') for the user.
 */
export async function checkScheduledLimit(userId: string): Promise<{
  allowed: boolean
  used: number
  limit: number
  planName: string
}> {
  const { plan } = await resolveUserPlan(userId)

  const row = await queryOne<{ count: string }>(
    `SELECT COUNT(*)::TEXT AS count
     FROM posts
     WHERE user_id = $1 AND status = 'scheduled'`,
    [userId]
  )

  const used = parseInt(row?.count ?? "0", 10)

  return {
    allowed: plan.scheduledLimit === 0 ? false : used < plan.scheduledLimit,
    used,
    limit: plan.scheduledLimit,
    planName: plan.name,
  }
}

/**
 * Returns posts used this month and scheduled posts count for /me/plan usage.
 */
export async function getUserUsage(userId: string): Promise<{
  postsThisMonth: number
  scheduledPosts: number
}> {
  const [monthRow, scheduledRow] = await Promise.all([
    queryOne<{ count: string }>(
      `SELECT COUNT(*)::TEXT AS count
       FROM posts
       WHERE user_id = $1
         AND status != 'draft'
         AND DATE_TRUNC('month', created_at) = DATE_TRUNC('month', NOW())`,
      [userId]
    ),
    queryOne<{ count: string }>(
      `SELECT COUNT(*)::TEXT AS count
       FROM posts
       WHERE user_id = $1 AND status = 'scheduled'`,
      [userId]
    ),
  ])

  return {
    postsThisMonth: parseInt(monthRow?.count ?? "0", 10),
    scheduledPosts: parseInt(scheduledRow?.count ?? "0", 10),
  }
}
