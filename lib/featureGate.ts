import { query, queryOne } from "@/lib/db"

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
  features: string[]
}

async function resolveUserPlan(userId: string): Promise<UserPlanData & { expiresAt?: string | null }> {
  // Check for active subscriptions that haven't expired
  const enrolled = await queryOne<PlanRow & { expires_at?: string | null }>(
    `SELECT s.id, s.name, s.price,
            s.post_limit AS "postLimit",
            s.scheduled_limit AS "scheduledLimit",
            s.account_limit AS "accountLimit",
            se.expires_at
     FROM subscription_enrollments se
     JOIN subscriptions s ON s.id = se.subscription_id
     WHERE se.user_id = $1 
       AND se.is_active = TRUE 
       AND (se.expires_at IS NULL OR se.expires_at > NOW())
     ORDER BY se.enrolled_at DESC
     LIMIT 1`,
    [userId]
  )

  // If user has an expired subscription, deactivate it automatically
  if (!enrolled) {
    await query(
      `UPDATE subscription_enrollments 
       SET is_active = FALSE, updated_at = NOW()
       WHERE user_id = $1 
         AND is_active = TRUE 
         AND expires_at IS NOT NULL 
         AND expires_at <= NOW()`,
      [userId]
    )
  }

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
    expiresAt: enrolled?.expires_at || null,
  }
}

export async function getUserPlan(userId: string): Promise<UserPlanData & { expiresAt?: string | null }> {
  return resolveUserPlan(userId)
}

export async function hasFeature(userId: string, endpoint: string): Promise<boolean> {
  const { features } = await resolveUserPlan(userId)
  return features.includes(endpoint)
}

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
       AND published_at IS NOT NULL
       AND DATE_TRUNC('month', published_at) = DATE_TRUNC('month', NOW())`,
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

  const unlimited = plan.scheduledLimit < 0 || plan.scheduledLimit === 999999
  return {
    allowed: plan.scheduledLimit === 0 ? false : unlimited ? true : used < plan.scheduledLimit,
    used,
    limit: plan.scheduledLimit,
    planName: plan.name,
  }
}

export async function checkAccountLimit(userId: string): Promise<{
  allowed: boolean
  used: number
  limit: number
  planName: string
}> {
  const { plan } = await resolveUserPlan(userId)

  const row = await queryOne<{ count: string }>(
    `SELECT COUNT(*)::TEXT AS count
     FROM social_accounts
     WHERE user_id = $1 AND connection_status = 'connected'`,
    [userId]
  )

  const used = parseInt(row?.count ?? "0", 10)
  const unlimited = plan.accountLimit < 0 || plan.accountLimit === 999999

  return {
    allowed: unlimited ? true : used < plan.accountLimit,
    used,
    limit: plan.accountLimit,
    planName: plan.name,
  }
}

export async function getUserUsage(userId: string): Promise<{
  postsThisMonth: number
  scheduledPosts: number
  connectedAccounts: number
}> {
  const [monthRow, scheduledRow, accountsRow] = await Promise.all([
    queryOne<{ count: string }>(
      `SELECT COUNT(*)::TEXT AS count
       FROM posts
       WHERE user_id = $1
         AND status != 'draft'
         AND published_at IS NOT NULL
         AND DATE_TRUNC('month', published_at) = DATE_TRUNC('month', NOW())`,
      [userId]
    ),
    queryOne<{ count: string }>(
      `SELECT COUNT(*)::TEXT AS count
       FROM posts
       WHERE user_id = $1 AND status = 'scheduled'`,
      [userId]
    ),
    queryOne<{ count: string }>(
      `SELECT COUNT(*)::TEXT AS count
       FROM social_accounts
       WHERE user_id = $1 AND connection_status = 'connected'`,
      [userId]
    ),
  ])

  return {
    postsThisMonth: parseInt(monthRow?.count ?? "0", 10),
    scheduledPosts: parseInt(scheduledRow?.count ?? "0", 10),
    connectedAccounts: parseInt(accountsRow?.count ?? "0", 10),
  }
}
