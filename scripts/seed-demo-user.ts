import { Client } from "pg"
import bcrypt from "bcryptjs"

const client = new Client({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || "SMMAssistant",
  ssl: process.env.DB_SSL_MODE === "require" ? { rejectUnauthorized: false } : false,
})

const EMAIL = "demo@vibesocial.app"
const PASSWORD = "Demo1234!"
const NAME = "Demo User"

async function main() {
  await client.connect()

  const existing = await client.query("SELECT id FROM users WHERE email = $1", [EMAIL])
  if (existing.rows.length > 0) {
    console.log(`Demo user already exists (id: ${existing.rows[0].id})`)
    console.log(`  email:    ${EMAIL}`)
    console.log(`  password: ${PASSWORD}`)
    await client.end()
    return
  }

  const hash = await bcrypt.hash(PASSWORD, 12)
  const result = await client.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'owner')
     RETURNING id`,
    [NAME, EMAIL, hash]
  )

  console.log(`Created demo user (id: ${result.rows[0].id})`)
  console.log(`  email:    ${EMAIL}`)
  console.log(`  password: ${PASSWORD}`)

  await client.end()
}

main().catch(err => {
  console.error("Error:", err instanceof Error ? err.message : err)
  process.exit(1)
})
