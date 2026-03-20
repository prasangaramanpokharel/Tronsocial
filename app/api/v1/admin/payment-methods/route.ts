import { NextRequest, NextResponse } from "next/server"
import { query, queryOne } from "@/lib/db"
import { requireAdmin, isNextResponse } from "@/lib/admin/auth"
import { uploadToCloudinary } from "@/services/storage/cloudinary"

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const rows = await query<Record<string, unknown>>(`
    SELECT pm.*, pman.qr_path, pman.bank_name, pman.account_name,
           pman.account_number, pman.instructions
    FROM payment_methods pm
    LEFT JOIN payment_manual pman ON pman.payment_method_id = pm.id
    ORDER BY pm.created_at ASC
  `)

  return NextResponse.json(rows.map((r) => ({
    id: r.id,
    name: r.name,
    status: r.status,
    qrPath: r.qr_path ?? null,
    bankName: r.bank_name ?? null,
    accountName: r.account_name ?? null,
    accountNumber: r.account_number ?? null,
    instructions: r.instructions ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  })))
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  let name: string
  let status: string
  let bankName: string | null = null
  let accountName: string | null = null
  let accountNumber: string | null = null
  let instructions: string | null = null
  let qrFile: File | null = null

  const contentType = request.headers.get("content-type") ?? ""

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData()
    name = (form.get("name") as string | null) ?? ""
    status = (form.get("status") as string | null) ?? "active"
    bankName = (form.get("bankName") as string | null) || null
    accountName = (form.get("accountName") as string | null) || null
    accountNumber = (form.get("accountNumber") as string | null) || null
    instructions = (form.get("instructions") as string | null) || null
    qrFile = form.get("qr") as File | null
  } else {
    const body = await request.json()
    name = body.name ?? ""
    status = body.status ?? "active"
    bankName = body.bankName ?? null
    accountName = body.accountName ?? null
    accountNumber = body.accountNumber ?? null
    instructions = body.instructions ?? null
  }

  if (!name.trim()) {
    return NextResponse.json({ message: "name is required" }, { status: 400 })
  }
  if (!["active", "inactive"].includes(status)) {
    return NextResponse.json({ message: "invalid status" }, { status: 400 })
  }

  const pm = await queryOne<Record<string, unknown>>(
    `INSERT INTO payment_methods (name, status) VALUES ($1, $2) RETURNING *`,
    [name.trim(), status]
  )
  if (!pm) return NextResponse.json({ message: "Failed to create" }, { status: 500 })

  let qrPath: string | null = null

  if (qrFile && qrFile.size > 0) {
    try {
      const buffer = Buffer.from(await qrFile.arrayBuffer())
      const uploadResult = await uploadToCloudinary(
        buffer,
        qrFile.type,
        qrFile.name,
        'admin', // Use admin as userId for payment method QR codes
        'payment_qr'
      )
      qrPath = uploadResult.secureUrl // Use direct Cloudinary URL for consistency
    } catch (error) {
      return NextResponse.json({ 
        message: `QR upload failed: ${error instanceof Error ? error.message : 'Unknown error'}` 
      }, { status: 500 })
    }
  }

  const hasManual = bankName || accountName || accountNumber || instructions || qrPath
  if (hasManual) {
    await query(
      `INSERT INTO payment_manual (payment_method_id, bank_name, account_name, account_number, instructions, qr_path)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (payment_method_id) DO UPDATE
         SET bank_name = EXCLUDED.bank_name,
             account_name = EXCLUDED.account_name,
             account_number = EXCLUDED.account_number,
             instructions = EXCLUDED.instructions,
             qr_path = COALESCE(EXCLUDED.qr_path, payment_manual.qr_path)`,
      [pm.id, bankName, accountName, accountNumber, instructions, qrPath]
    )
  }

  return NextResponse.json({
    id: pm.id,
    name: pm.name,
    status: pm.status,
    qrPath,
    bankName,
    accountName,
    accountNumber,
    instructions,
    createdAt: pm.created_at,
    updatedAt: pm.updated_at,
  }, { status: 201 })
}
