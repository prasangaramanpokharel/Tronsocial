import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { query } from "@/lib/db"
import { checkPostLimit } from "@/lib/featureGate"

export async function POST(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  let rows: Array<{ platform: string; content: string; scheduled_at: string; tags?: string; account_ids?: string }> = []

  const contentType = request.headers.get("content-type") ?? ""
  if (contentType.includes("text/csv") || contentType.includes("text/plain")) {
    const text = await request.text()
    rows = parseCSV(text)
  } else {
    const body = await request.json().catch(() => ({}))
    if (Array.isArray(body.rows)) {
      rows = body.rows
    } else if (Array.isArray(body.posts)) {
      rows = body.posts
    } else if (typeof body.csv === "string") {
      rows = parseCSV(body.csv)
    }
  }

  if (!rows || rows.length === 0) {
    return NextResponse.json({ message: "No rows provided" }, { status: 400 })
  }

  const limitCheck = await checkPostLimit(payload.sub)
  if (!limitCheck.allowed) {
    return NextResponse.json(
      {
        message: `You've used ${limitCheck.used}/${limitCheck.limit} posts this month on the ${limitCheck.planName} plan.`,
        upgradeRequired: true,
        used: limitCheck.used,
        limit: limitCheck.limit,
        planName: limitCheck.planName,
      },
      { status: 429 }
    )
  }

  const VALID_PLATFORMS = ["facebook", "instagram", "tiktok", "youtube"]
  const created: string[] = []
  const errors: Array<{ row: number; message: string }> = []

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    if (!row.platform || !VALID_PLATFORMS.includes(row.platform.toLowerCase())) {
      errors.push({ row: i + 1, message: `Invalid platform: ${row.platform}` })
      continue
    }
    if (!row.content || row.content.trim().length === 0) {
      errors.push({ row: i + 1, message: "Content is required" })
      continue
    }

    let scheduledAt: Date | null = null
    if (row.scheduled_at) {
      const parsed = new Date(row.scheduled_at)
      if (isNaN(parsed.getTime())) {
        errors.push({ row: i + 1, message: `Invalid scheduled_at: ${row.scheduled_at}` })
        continue
      }
      scheduledAt = parsed
    }

    const tags = row.tags
      ? row.tags.split("|").map((t) => t.trim()).filter(Boolean)
      : []

    const accountIds = Array.isArray(row.account_ids)
      ? (row.account_ids as string[])
      : row.account_ids
        ? row.account_ids.split("|").map((a: string) => a.trim()).filter(Boolean)
        : []

    try {
      const result = await query<{ id: string }>(
        `INSERT INTO posts (user_id, platform, account_ids, content, tags, scheduled_at, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id`,
        [
          payload.sub,
          row.platform.toLowerCase(),
          accountIds,
          row.content.trim(),
          tags,
          scheduledAt,
          scheduledAt ? "scheduled" : "draft",
        ]
      )
      if (result[0]) created.push(result[0].id)
    } catch (err) {
      errors.push({ row: i + 1, message: err instanceof Error ? err.message : "Insert failed" })
    }
  }

  return NextResponse.json({
    created: created.length,
    errors,
    ids: created,
  })
}

function parseCSV(text: string): Array<{ platform: string; content: string; scheduled_at: string; tags?: string; account_ids?: string }> {
  const lines = text.trim().split(/\r?\n/)
  if (lines.length < 2) return []

  const header = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/"/g, ""))
  const rows = []

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue
    const values = parseCSVLine(line)
    const row: Record<string, string> = {}
    header.forEach((h, idx) => {
      row[h] = values[idx] ?? ""
    })
    rows.push({
      platform: row["platform"] ?? "",
      content: row["content"] ?? "",
      scheduled_at: row["scheduled_at"] ?? row["scheduledat"] ?? "",
      tags: row["tags"] ?? "",
      account_ids: row["account_ids"] ?? row["accountids"] ?? "",
    })
  }
  return rows
}

function parseCSVLine(line: string): string[] {
  const result: string[] = []
  let current = ""
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      inQuotes = !inQuotes
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim())
      current = ""
    } else {
      current += ch
    }
  }
  result.push(current.trim())
  return result
}
