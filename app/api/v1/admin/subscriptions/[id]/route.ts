import { NextRequest, NextResponse } from "next/server"
import { query, queryOne } from "@/lib/db"
import { requireAdmin, isNextResponse } from "@/lib/admin-auth"
import { UpdateSubscriptionPayload, Feature } from "@/types/subscription"

function rowToSub(r: Record<string, unknown>) {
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

// ── GET /api/v1/admin/subscriptions/[id] ────────────────────────────────────

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const { id } = await params

  const row = await queryOne<Record<string, unknown>>(
    "SELECT * FROM subscriptions WHERE id = $1",
    [id]
  )
  if (!row) return NextResponse.json({ message: "Not found" }, { status: 404 })

  const features = await query<Record<string, unknown>>(
    `SELECT f.* FROM features f
     JOIN subscription_features sf ON sf.feature_id = f.id
     WHERE sf.subscription_id = $1`,
    [id]
  )

  return NextResponse.json({ ...rowToSub(row), features: features.map(rowToFeature) })
}

// ── PATCH /api/v1/admin/subscriptions/[id] ──────────────────────────────────

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const { id } = await params
  const body: UpdateSubscriptionPayload = await request.json()

  const existing = await queryOne<Record<string, unknown>>(
    "SELECT * FROM subscriptions WHERE id = $1",
    [id]
  )
  if (!existing) return NextResponse.json({ message: "Not found" }, { status: 404 })

  const name = body.name?.trim() ?? (existing.name as string)
  const description =
    body.description !== undefined ? (body.description?.trim() ?? null) : (existing.description as string | null)
  const price = body.price !== undefined ? body.price : Number(existing.price)
  const isActive = body.isActive !== undefined ? body.isActive : (existing.is_active as boolean)
  const sortOrder = body.sortOrder !== undefined ? body.sortOrder : (existing.sort_order as number)
  const postLimit = body.postLimit !== undefined ? body.postLimit : (existing.post_limit as number)
  const scheduledLimit = body.scheduledLimit !== undefined ? body.scheduledLimit : (existing.scheduled_limit as number)
  const accountLimit = body.accountLimit !== undefined ? body.accountLimit : (existing.account_limit as number)

  const updated = await queryOne<Record<string, unknown>>(
    `UPDATE subscriptions
     SET name = $1, description = $2, price = $3, is_active = $4, sort_order = $5,
         post_limit = $6, scheduled_limit = $7, account_limit = $8, updated_at = NOW()
     WHERE id = $9
     RETURNING *`,
    [name, description, price, isActive, sortOrder, postLimit, scheduledLimit, accountLimit, id]
  )

  if (!updated) return NextResponse.json({ message: "Update failed" }, { status: 500 })

  // Sync features if provided
  if (body.featureIds !== undefined) {
    await query("DELETE FROM subscription_features WHERE subscription_id = $1", [id])
    for (const fid of body.featureIds) {
      await query(
        `INSERT INTO subscription_features (subscription_id, feature_id)
         VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [id, fid]
      )
    }
  }

  const features = await query<Record<string, unknown>>(
    `SELECT f.* FROM features f
     JOIN subscription_features sf ON sf.feature_id = f.id
     WHERE sf.subscription_id = $1`,
    [id]
  )

  return NextResponse.json({ ...rowToSub(updated), features: features.map(rowToFeature) })
}

// ── DELETE /api/v1/admin/subscriptions/[id] ─────────────────────────────────

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const { id } = await params

  // Prevent deleting if users are enrolled
  const enrolled = await queryOne<{ count: string }>(
    "SELECT COUNT(*) AS count FROM subscription_enrollments WHERE subscription_id = $1 AND is_active = TRUE",
    [id]
  )
  if (enrolled && Number(enrolled.count) > 0) {
    return NextResponse.json(
      { message: "Cannot delete a plan with active enrollments. Deactivate it instead." },
      { status: 409 }
    )
  }

  await query("DELETE FROM subscriptions WHERE id = $1", [id])
  return new NextResponse(null, { status: 204 })
}
