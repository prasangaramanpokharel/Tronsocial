import { NextRequest, NextResponse } from "next/server"
import { writeFile, mkdir } from "fs/promises"
import path from "path"
import { verifyToken, getTokenFromRequest } from "@/lib/auth"

async function requireUser(request: NextRequest) {
  const token = getTokenFromRequest(request)
  if (!token) return null
  return verifyToken(token)
}

export async function POST(request: NextRequest) {
  const user = await requireUser(request)
  if (!user) return NextResponse.json({ message: "Unauthorized" }, { status: 401 })

  const form = await request.formData()
  const file = form.get("screenshot") as File | null

  if (!file || file.size === 0) {
    return NextResponse.json({ message: "screenshot file is required" }, { status: 400 })
  }

  const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"]
  if (!allowed.includes(file.type)) {
    return NextResponse.json({ message: "Only JPG, PNG, WebP, or GIF allowed" }, { status: 400 })
  }

  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ message: "File must be under 5MB" }, { status: 400 })
  }

  const ext = file.name.split(".").pop() ?? "jpg"
  const filename = `pay_${user.sub}_${Date.now()}.${ext}`
  const dir = path.join(process.cwd(), "public", "uploads", "payments")

  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, filename), Buffer.from(await file.arrayBuffer()))

  return NextResponse.json({ url: `/uploads/payments/${filename}` }, { status: 201 })
}
