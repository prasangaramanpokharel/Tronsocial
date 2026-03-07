import { NextRequest, NextResponse } from "next/server"
import { query, queryOne } from "@/lib/db"
import { requireAdmin, isNextResponse } from "@/lib/admin-auth"
import { UpdateFeaturePayload, Feature } from "@/types/subscription"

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

// ── GET /api/v1/admin/features/[id] ─────────────────────────────────────────

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const { id } = await params
  const row = await queryOne<Record<string, unknown>>(
    "SELECT * FROM features WHERE id = $1",
    [id]
  )
  if (!row) return NextResponse.json({ message: "Not found" }, { status: 404 })
  return NextResponse.json(rowToFeature(row))
}

// ── PATCH /api/v1/admin/features/[id] ───────────────────────────────────────

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const { id } = await params
  const body: UpdateFeaturePayload = await request.json()

  const existing = await queryOne<Record<string, unknown>>(
    "SELECT * FROM features WHERE id = $1",
    [id]
  )
  if (!existing) return NextResponse.json({ message: "Not found" }, { status: 404 })

  const name = body.name?.trim() ?? (existing.name as string)
  const endpoint = body.endpoint?.trim() ?? (existing.endpoint as string)
  const description =
    body.description !== undefined
      ? (body.description?.trim() ?? null)
      : (existing.description as string | null)

  // Check endpoint uniqueness if changed
  if (endpoint !== existing.endpoint) {
    const conflict = await queryOne(
      "SELECT id FROM features WHERE LOWER(endpoint) = LOWER($1) AND id != $2",
      [endpoint, id]
    )
    if (conflict) {
      return NextResponse.json(
        { message: "Another feature with this endpoint already exists" },
        { status: 409 }
      )
    }
  }

  const updated = await queryOne<Record<string, unknown>>(
    `UPDATE features
     SET name = $1, endpoint = $2, description = $3, updated_at = NOW()
     WHERE id = $4
     RETURNING *`,
    [name, endpoint, description, id]
  )

  if (!updated) return NextResponse.json({ message: "Update failed" }, { status: 500 })
  return NextResponse.json(rowToFeature(updated))
}

// ── DELETE /api/v1/admin/features/[id] ──────────────────────────────────────

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const { id } = await params
  await query("DELETE FROM features WHERE id = $1", [id])
  return new NextResponse(null, { status: 204 })
}
