import { NextRequest, NextResponse } from "next/server"
import { query, queryOne } from "@/lib/db"
import { requireAdmin, isNextResponse } from "@/lib/admin-auth"
import { CreateFeaturePayload, Feature } from "@/types/subscription"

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

// ── GET /api/v1/admin/features ───────────────────────────────────────────────

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const rows = await query<Record<string, unknown>>(
    "SELECT * FROM features ORDER BY name ASC"
  )
  return NextResponse.json(rows.map(rowToFeature))
}

// ── POST /api/v1/admin/features ──────────────────────────────────────────────

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const body: CreateFeaturePayload = await request.json()

  if (!body.name?.trim()) {
    return NextResponse.json({ message: "name is required" }, { status: 400 })
  }
  if (!body.endpoint?.trim()) {
    return NextResponse.json({ message: "endpoint is required" }, { status: 400 })
  }

  const conflict = await queryOne(
    "SELECT id FROM features WHERE LOWER(endpoint) = LOWER($1)",
    [body.endpoint.trim()]
  )
  if (conflict) {
    return NextResponse.json(
      { message: "A feature with this endpoint already exists" },
      { status: 409 }
    )
  }

  const row = await queryOne<Record<string, unknown>>(
    `INSERT INTO features (name, endpoint, description)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [body.name.trim(), body.endpoint.trim(), body.description?.trim() ?? null]
  )

  if (!row) return NextResponse.json({ message: "Failed to create feature" }, { status: 500 })
  return NextResponse.json(rowToFeature(row), { status: 201 })
}
