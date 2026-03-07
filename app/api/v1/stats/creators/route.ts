import { NextResponse } from "next/server"
import { queryOne } from "@/lib/db"

export const revalidate = 3600 // cache for 1 hour

export async function GET() {
  try {
    const row = await queryOne<{ count: string }>("SELECT COUNT(*)::text AS count FROM users")
    const count = parseInt(row?.count ?? "0", 10)
    return NextResponse.json({ count })
  } catch {
    return NextResponse.json({ count: 0 })
  }
}
