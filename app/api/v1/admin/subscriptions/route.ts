import { NextRequest, NextResponse } from "next/server"
import { query, queryOne } from "@/lib/db"
import { requireAdmin, isNextResponse } from "@/lib/admin-auth"
import {
  CreateSubscriptionPayload,
  UpdateSubscriptionPayload,
  Subscription,
  Feature,
} from "@/types/subscription"

// ── helpers ──────────────────────────────────────────────────────────────────

function rowToSubscription(r: Record<string, unknown>): Subscription {
  return {
    id: r.id as string,
    name: r.name as string,
    description: (r.description as string) ?? null,
    price: Number(r.price),
    isActive: r.is_active as boolean,
    sortOrder: r.sort_order as number,
    postLimit: (r.post_limit as number) ?? 5,
    scheduledLimit: (r.scheduled_limit as number) ?? 0,
    accountLimit: (r.account_limit as number) ?? 1,
    createdAt: (r.created_at as Date).toISOString(),
    updatedAt: (r.updated_at as Date).toISOString(),
  }
}

function rowToFeature(r: Record<string, unknown>): Feature {
  return {
    id: r.id as string,
    name: r.name as string,
    endpoint: r.endpoint as string,
    description: (r.description as string) ?? null,
    createdAt: (r.created_at as Date).toISOString(),
    updatedAt: (r.updated_at as Date).toISOString(),
  }
}

// ── GET /api/v1/admin/subscriptions ─────────────────────────────────────────

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const rows = await query<Record<string, unknown>>(
    `SELECT s.*,
       COALESCE(
         json_agg(
           json_build_object(
             'id', f.id,
             'name', f.name,
             'endpoint', f.endpoint,
             'description', f.description,
             'createdAt', f.created_at,
             'updatedAt', f.updated_at
           )
         ) FILTER (WHERE f.id IS NOT NULL),
         '[]'
       ) AS features
     FROM subscriptions s
     LEFT JOIN subscription_features sf ON sf.subscription_id = s.id
     LEFT JOIN features f ON f.id = sf.feature_id
     GROUP BY s.id
     ORDER BY s.sort_order ASC, s.created_at ASC`
  )

  const result = rows.map((r) => ({
    ...rowToSubscription(r),
    features: (r.features as Feature[]) ?? [],
  }))

  return NextResponse.json(result)
}

// ── POST /api/v1/admin/subscriptions ────────────────────────────────────────

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const body: CreateSubscriptionPayload = await request.json()

  if (!body.name?.trim()) {
    return NextResponse.json({ message: "name is required" }, { status: 400 })
  }
  if (body.price == null || body.price < 0) {
    return NextResponse.json({ message: "price must be >= 0" }, { status: 400 })
  }

  // Check unique name
  const existing = await queryOne(
    "SELECT id FROM subscriptions WHERE LOWER(name) = LOWER($1)",
    [body.name.trim()]
  )
  if (existing) {
    return NextResponse.json({ message: "A plan with this name already exists" }, { status: 409 })
  }

  const row = await queryOne<Record<string, unknown>>(
    `INSERT INTO subscriptions (name, description, price, sort_order, post_limit, scheduled_limit, account_limit)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      body.name.trim(),
      body.description?.trim() ?? null,
      body.price,
      body.sortOrder ?? 0,
      body.postLimit ?? 5,
      body.scheduledLimit ?? 0,
      body.accountLimit ?? 1,
    ]
  )

  if (!row) {
    return NextResponse.json({ message: "Failed to create subscription" }, { status: 500 })
  }

  const sub = rowToSubscription(row)

  // Attach features if provided
  if (body.featureIds?.length) {
    for (const fid of body.featureIds) {
      await query(
        `INSERT INTO subscription_features (subscription_id, feature_id)
         VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [sub.id, fid]
      )
    }
  }

  const features = await query<Record<string, unknown>>(
    `SELECT f.* FROM features f
     JOIN subscription_features sf ON sf.feature_id = f.id
     WHERE sf.subscription_id = $1`,
    [sub.id]
  )

  return NextResponse.json({ ...sub, features: features.map(rowToFeature) }, { status: 201 })
}
