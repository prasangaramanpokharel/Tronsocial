import { Pool } from "pg"

// Use DATABASE_URL for the Supabase Transaction Pooler (port 6543, ?pgbouncer=true).
// Use DATABASE_URL_DIRECT (port 5432) only for migrations/scripts that need session mode.
// Transaction Pooler URL format:
//   postgresql://postgres.[project]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres?pgbouncer=true
//
// In Vercel env vars set:
//   DATABASE_URL       → Transaction Pooler URL  (port 6543, pgbouncer=true)
//   DATABASE_URL_DIRECT → Direct connection URL   (port 5432) — migrations only

let pool: Pool | null = null

function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      // Serverless-safe settings: one connection per function instance,
      // released quickly so PgBouncer can recycle it.
      max: 1,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
    })

    pool.on("error", (err) => {
      console.error("pg pool error", err)
      pool = null // force re-creation on next request
    })
  }
  return pool
}

export async function query<T = any>(text: string, params?: any[]): Promise<T[]> {
  const result = await getPool().query(text, params)
  return result.rows
}

export async function queryOne<T = any>(text: string, params?: any[]): Promise<T | null> {
  const rows = await query<T>(text, params)
  return rows[0] ?? null
}

// Export the getter, not the result of calling it, so no connection is opened at module load time.
export default getPool
