import { Pool } from "pg"

function connectionString(): string {
  const ref = process.env.NEXT_PUBLIC_SUPABASE_URL?.match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1]
  if (ref) {
    const pass = encodeURIComponent(process.env.SUPABASE_DB_PASSWORD || "postgres")
    return `postgresql://postgres.${ref}:${pass}@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true`
  }
  const url = process.env.DATABASE_URL
  if (!url) throw new Error("DATABASE_URL environment variable is required")
  return url
}

const pool = new Pool({
  connectionString: connectionString(),
  ssl: { rejectUnauthorized: false },
  max: 3,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
})

export async function query<T>(text: string, params?: unknown[]): Promise<T[]> {
  const result = await pool.query(text, params as unknown[])
  return result.rows as T[]
}

export async function queryOne<T>(text: string, params?: unknown[]): Promise<T | null> {
  const rows = await query<T>(text, params)
  return rows[0] ?? null
}

// Export the getter, not the result of calling it, so no connection is opened at module load time.
export default pool
