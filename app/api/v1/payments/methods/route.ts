import { NextResponse } from "next/server"
import { query } from "@/lib/db"

export async function GET() {
  const check = await query<{ exists: boolean }>(
    `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'payment_methods') AS exists`
  )
  if (!check[0]?.exists) return NextResponse.json([])

  const rows = await query<Record<string, unknown>>(`
    SELECT pm.id, pm.name, pman.qr_path, pman.bank_name,
           pman.account_name, pman.account_number, pman.instructions
    FROM payment_methods pm
    LEFT JOIN payment_manual pman ON pman.payment_method_id = pm.id
    WHERE pm.status = 'active'
    ORDER BY pm.created_at ASC
  `)

  return NextResponse.json(rows.map((r) => ({
    id: r.id,
    name: r.name,
    qrPath: r.qr_path ?? null,
    bankName: r.bank_name ?? null,
    accountName: r.account_name ?? null,
    accountNumber: r.account_number ?? null,
    instructions: r.instructions ?? null,
  })))
}
