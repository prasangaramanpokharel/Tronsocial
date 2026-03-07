import { NextResponse } from "next/server"
import { query } from "@/lib/db"

/**
 * GET /api/v1/plans
 * Public endpoint — returns active subscription plans with their features.
 * Used by the landing page Pricing section to stay in sync with the DB.
 */
export async function GET() {
  try {
    const plans = await query<{
      id: string
      name: string
      price: number
      postLimit: number
      scheduledLimit: number
      accountLimit: number
      description: string | null
      sortOrder: number
    }>(
      `SELECT id, name, price,
              post_limit        AS "postLimit",
              scheduled_limit   AS "scheduledLimit",
              account_limit     AS "accountLimit",
              description,
              sort_order        AS "sortOrder"
       FROM subscriptions
       WHERE is_active = TRUE
       ORDER BY sort_order ASC`
    )

    // Fetch features per plan in one query
    const features = await query<{ subscriptionId: string; endpoint: string; featureName: string }>(
      `SELECT sf.subscription_id AS "subscriptionId",
              f.endpoint,
              f.name             AS "featureName"
       FROM subscription_features sf
       JOIN features f ON f.id = sf.feature_id
       WHERE sf.subscription_id = ANY($1::uuid[])`,
      [plans.map((p) => p.id)]
    )

    const featuresByPlan: Record<string, string[]> = {}
    for (const f of features) {
      if (!featuresByPlan[f.subscriptionId]) featuresByPlan[f.subscriptionId] = []
      featuresByPlan[f.subscriptionId].push(f.featureName)
    }

    return NextResponse.json(
      plans.map((p) => ({
        id: p.id,
        name: p.name,
        price: p.price,
        postLimit: p.postLimit,
        scheduledLimit: p.scheduledLimit,
        accountLimit: p.accountLimit,
        description: p.description,
        features: featuresByPlan[p.id] ?? [],
      })),
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    )
  } catch {
    return NextResponse.json({ message: "Failed to load plans" }, { status: 500 })
  }
}
