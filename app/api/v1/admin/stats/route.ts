import { NextRequest, NextResponse } from "next/server"
import { queryOne } from "@/lib/db"
import { requireAdmin, isNextResponse } from "@/lib/admin-auth"

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const [users, tickets, subscriptions, openTickets, pendingPayments] = await Promise.all([
    queryOne<{ count: string }>("SELECT COUNT(*) AS count FROM users"),
    queryOne<{ count: string }>("SELECT COUNT(*) AS count FROM tickets"),
    queryOne<{ count: string }>("SELECT COUNT(*) AS count FROM subscription_enrollments WHERE is_active = TRUE"),
    queryOne<{ count: string }>("SELECT COUNT(*) AS count FROM tickets WHERE status = 'open'"),
    queryOne<{ count: string }>("SELECT COUNT(*) AS count FROM payments WHERE status = 'pending'"),
  ])

  return NextResponse.json({
    totalUsers: Number(users?.count ?? 0),
    totalTickets: Number(tickets?.count ?? 0),
    activeEnrollments: Number(subscriptions?.count ?? 0),
    openTickets: Number(openTickets?.count ?? 0),
    pendingPayments: Number(pendingPayments?.count ?? 0),
  })
}
