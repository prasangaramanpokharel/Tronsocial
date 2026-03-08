import { NextResponse } from "next/server"
import { createRouteHandlerClient } from "@/lib/supabase/server"

export const revalidate = 3600

export async function GET() {
  try {
    const supabase = await createRouteHandlerClient()
    const { count } = await supabase.from("users").select("*", { count: "exact", head: true })
    return NextResponse.json({ count: count ?? 0 })
  } catch {
    return NextResponse.json({ count: 0 })
  }
}
