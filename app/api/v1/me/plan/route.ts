import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { getUserPlan, getUserUsage } from "@/lib/feature-gate"

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const [{ plan, features }, usage] = await Promise.all([
    getUserPlan(payload.sub),
    getUserUsage(payload.sub),
  ])

  return NextResponse.json({
    plan: {
      id: plan.id,
      name: plan.name,
      price: plan.price,
      postLimit: plan.postLimit,
      scheduledLimit: plan.scheduledLimit,
      accountLimit: plan.accountLimit,
    },
    features,
    usage,
  })
}
