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

// Admin users to create
const ADMIN_USERS = [
  {
    email: "demo@vibesocial.app",
    password: "Demo1234!",
    name: "Demo User",
    role: "owner"
  },
  {
    email: "prasangaramanpokharel@gmail.com", 
    password: "R@man741",
    name: "Prasanga Pokharel",
    role: "owner"
  }
]

async function createUser(client: Client, user: typeof ADMIN_USERS[0]) {
  const existing = await client.query("SELECT id FROM users WHERE email = $1", [user.email])
  if (existing.rows.length > 0) {
    console.log(`✅ User already exists: ${user.email} (id: ${existing.rows[0].id})`)
    return existing.rows[0].id
  }

  const hash = await bcrypt.hash(user.password, 12)
  const result = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id`,
    [user.name, user.email, hash, user.role]
  )

  console.log(`✅ Created admin user: ${user.email} (id: ${result.rows[0].id})`)
  console.log(`   Password: ${user.password}`)
  return result.rows[0].id
}

async function main() {
  const client = new Client({
    connectionString: connectionString(),
    ssl: { rejectUnauthorized: false },
  })
  await client.connect()

  console.log("🚀 Seeding admin users...")
  
  for (const user of ADMIN_USERS) {
    await createUser(client, user)
  }

  console.log("\n🎉 Admin users seeding complete!")
  console.log("\n📋 Admin Login Credentials:")
  console.log("=" .repeat(50))
  for (const user of ADMIN_USERS) {
    console.log(`Email: ${user.email}`)
    console.log(`Password: ${user.password}`)
    console.log(`Role: ${user.role}`)
    console.log("-".repeat(30))
  }

  await client.end()
}

main().catch(err => {
  process.stderr.write(String(err) + "\n")
  process.exit(1)
})
