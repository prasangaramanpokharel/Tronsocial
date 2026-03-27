import { Client } from "pg"

function connectionString(): string {
  const ref = process.env.NEXT_PUBLIC_SUPABASE_URL?.match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1]
  if (ref) {
    const pass = encodeURIComponent(process.env.SUPABASE_DB_PASSWORD || "postgres")
    return `postgresql://postgres.${ref}:${pass}@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true`
  }
  return process.env.DATABASE_URL!
}

async function main() {
  const client = new Client({
    connectionString: connectionString(),
    ssl: { rejectUnauthorized: false },
  })
  await client.connect()

  const result = await client.query('SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC')
  
  console.log('📊 Current Admin Users:')
  console.log('=' + '='.repeat(60))
  result.rows.forEach(user => {
    console.log(`ID: ${user.id}`)
    console.log(`Name: ${user.name}`)
    console.log(`Email: ${user.email}`)
    console.log(`Role: ${user.role}`)
    console.log(`Created: ${user.created_at}`)
    console.log('-'.repeat(40))
  })
  
  await client.end()
}

main().catch(err => {
  console.error('Error:', err)
  process.exit(1)
})