import { NextRequest, NextResponse } from "next/server"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"
import { getUserPlan, getUserUsage } from "@/lib/featureGate"

export async function GET(request: NextRequest) {
  const token = getTokenFromRequest(request)
  const payload = token ? await verifyToken(token) : null
  if (!payload) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  let planData: Awaited<ReturnType<typeof getUserPlan>>
  let usage: Awaited<ReturnType<typeof getUserUsage>>
  try {
    ;[planData, usage] = await Promise.all([
      getUserPlan(payload.sub),
      getUserUsage(payload.sub),
    ])
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load plan"
    return NextResponse.json({ message }, { status: 500 })
  }
  const { plan, features, expiresAt } = planData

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
    expiresAt,
  })
}
