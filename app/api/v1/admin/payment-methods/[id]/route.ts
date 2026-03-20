import { NextRequest, NextResponse } from "next/server"
import { query, queryOne } from "@/lib/db"
import { requireAdmin, isNextResponse } from "@/lib/admin/auth"
import { uploadToCloudinary, deleteFromCloudinary, validateUserAccess } from "@/services/storage/cloudinary"

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const { id } = await params

  let name: string | undefined
  let status: string | undefined
  let bankName: string | null | undefined
  let accountName: string | null | undefined
  let accountNumber: string | null | undefined
  let instructions: string | null | undefined
  let qrFile: File | null = null

  const contentType = request.headers.get("content-type") ?? ""

  if (contentType.includes("multipart/form-data")) {
    const form = await request.formData()
    name = (form.get("name") as string | null) ?? undefined
    status = (form.get("status") as string | null) ?? undefined
    bankName = (form.get("bankName") as string | null) || null
    accountName = (form.get("accountName") as string | null) || null
    accountNumber = (form.get("accountNumber") as string | null) || null
    instructions = (form.get("instructions") as string | null) || null
    qrFile = form.get("qr") as File | null
  } else {
    const body = await request.json()
    name = body.name
    status = body.status
    bankName = body.bankName !== undefined ? (body.bankName || null) : undefined
    accountName = body.accountName !== undefined ? (body.accountName || null) : undefined
    accountNumber = body.accountNumber !== undefined ? (body.accountNumber || null) : undefined
    instructions = body.instructions !== undefined ? (body.instructions || null) : undefined
  }

  const pm = await queryOne<Record<string, unknown>>(
    `SELECT * FROM payment_methods WHERE id = $1`, [id]
  )
  if (!pm) return NextResponse.json({ message: "Not found" }, { status: 404 })

  const updatedPm = await queryOne<Record<string, unknown>>(
    `UPDATE payment_methods
     SET name = COALESCE($1, name),
         status = COALESCE($2, status),
         updated_at = NOW()
     WHERE id = $3
     RETURNING *`,
    [name?.trim() ?? null, status ?? null, id]
  )

  const existing = await queryOne<{ qr_path: string }>(
    `SELECT qr_path FROM payment_manual WHERE payment_method_id = $1`, [id]
  )
  let qrPath: string | null = existing?.qr_path ?? null

  if (qrFile && qrFile.size > 0) {
    // Delete old QR if it exists and is a Cloudinary URL
    if (qrPath && (qrPath.includes('/api/v1/media/secure/') || qrPath.includes('res.cloudinary.com'))) {
      try {
        let cloudinaryId: string
        if (qrPath.includes('/api/v1/media/secure/')) {
          // API URL format
          cloudinaryId = decodeURIComponent(qrPath.split('/api/v1/media/secure/')[1])
        } else {
          // Direct Cloudinary URL format - extract public_id from URL
          const matches = qrPath.match(/\/([^\/]+)\/([^\/\.]+)/)
          if (matches) {
            cloudinaryId = `admin/payment_qr/${matches[2]}`
          } else {
            throw new Error('Could not extract Cloudinary public_id from URL')
          }
        }
        
        if (validateUserAccess('admin', cloudinaryId)) {
          await deleteFromCloudinary(cloudinaryId, 'admin')
        }
      } catch (error) {
        // Continue with upload even if deletion fails
        console.warn('Failed to delete old QR:', error)
      }
    }
    
    try {
      const buffer = Buffer.from(await qrFile.arrayBuffer())
      const uploadResult = await uploadToCloudinary(
        buffer,
        qrFile.type,
        qrFile.name,
        'admin',
        'payment_qr'
      )
      qrPath = uploadResult.secureUrl // Use direct Cloudinary URL for consistency
    } catch (error) {
      return NextResponse.json({ 
        message: `QR upload failed: ${error instanceof Error ? error.message : 'Unknown error'}` 
      }, { status: 500 })
    }
  }

  await query(
    `INSERT INTO payment_manual (payment_method_id, bank_name, account_name, account_number, instructions, qr_path)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (payment_method_id) DO UPDATE
       SET bank_name = COALESCE($2, payment_manual.bank_name),
           account_name = COALESCE($3, payment_manual.account_name),
           account_number = COALESCE($4, payment_manual.account_number),
           instructions = COALESCE($5, payment_manual.instructions),
           qr_path = COALESCE($6, payment_manual.qr_path),
           updated_at = NOW()`,
    [id, bankName ?? null, accountName ?? null, accountNumber ?? null, instructions ?? null, qrPath]
  )

  const updated = await queryOne<Record<string, unknown>>(
    `SELECT pman.bank_name, pman.account_name, pman.account_number, pman.instructions, pman.qr_path
     FROM payment_manual pman WHERE pman.payment_method_id = $1`, [id]
  )

  return NextResponse.json({
    id: updatedPm!.id,
    name: updatedPm!.name,
    status: updatedPm!.status,
    qrPath: updated?.qr_path ?? null,
    bankName: updated?.bank_name ?? null,
    accountName: updated?.account_name ?? null,
    accountNumber: updated?.account_number ?? null,
    instructions: updated?.instructions ?? null,
    createdAt: updatedPm!.created_at,
    updatedAt: updatedPm!.updated_at,
  })
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if (isNextResponse(auth)) return auth

  const { id } = await params

  const existing = await queryOne<{ qr_path: string }>(
    `SELECT qr_path FROM payment_manual WHERE payment_method_id = $1`, [id]
  )
  
  // Delete QR if it exists and is a Cloudinary URL
  if (existing?.qr_path && (existing.qr_path.includes('/api/v1/media/secure/') || existing.qr_path.includes('res.cloudinary.com'))) {
    try {
      let cloudinaryId: string
      if (existing.qr_path.includes('/api/v1/media/secure/')) {
        // API URL format
        cloudinaryId = decodeURIComponent(existing.qr_path.split('/api/v1/media/secure/')[1])
      } else {
        // Direct Cloudinary URL format - extract public_id from URL
        const matches = existing.qr_path.match(/\/([^\/]+)\/([^\/\.]+)/)
        if (matches) {
          cloudinaryId = `admin/payment_qr/${matches[2]}`
        } else {
          throw new Error('Could not extract Cloudinary public_id from URL')
        }
      }
      
      if (validateUserAccess('admin', cloudinaryId)) {
        await deleteFromCloudinary(cloudinaryId, 'admin')
      }
    } catch (error) {
      console.warn('Failed to delete QR during payment method deletion:', error)
    }
  }

  await query(`DELETE FROM payment_methods WHERE id = $1`, [id])
  return NextResponse.json({ success: true })
}
