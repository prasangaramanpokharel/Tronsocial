import { NextResponse } from "next/server"
import { queryOne } from "@/lib/db"

export const revalidate = 3600

export async function GET() {
  try {
    const row = await queryOne<{ count: string }>("SELECT COUNT(*) AS count FROM users")
    return NextResponse.json({ count: parseInt(row?.count ?? "0", 10) })
  } catch {
    return NextResponse.json({ count: 0 })
  }
}
