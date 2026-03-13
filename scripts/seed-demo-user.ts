import { Client } from "pg"
import bcrypt from "bcryptjs"

function connectionString(): string {
  const ref = process.env.NEXT_PUBLIC_SUPABASE_URL?.match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1]
  if (ref) {
    const pass = encodeURIComponent(process.env.SUPABASE_DB_PASSWORD || "postgres")
    return `postgresql://postgres.${ref}:${pass}@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true`
  }
  return process.env.DATABASE_URL!
}

const EMAIL = "demo@vibesocial.app"
const PASSWORD = "Demo1234!"
const NAME = "Demo User"

async function main() {
  const client = new Client({
    connectionString: connectionString(),
    ssl: { rejectUnauthorized: false },
  })
  await client.connect()

  const existing = await client.query("SELECT id FROM users WHERE email = $1", [EMAIL])
  if (existing.rows.length > 0) {
    process.stdout.write(`demo user already exists (id: ${existing.rows[0].id})\nemail: ${EMAIL}\npassword: ${PASSWORD}\n`)
    await client.end()
    return
  }

  const hash = await bcrypt.hash(PASSWORD, 12)
  const result = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'owner') RETURNING id`,
    [NAME, EMAIL, hash]
  )

  process.stdout.write(`created demo user (id: ${result.rows[0].id})\nemail: ${EMAIL}\npassword: ${PASSWORD}\n`)
  await client.end()
}

main().catch(err => {
  process.stderr.write(String(err) + "\n")
  process.exit(1)
})
