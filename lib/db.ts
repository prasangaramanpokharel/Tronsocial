import { createClient } from "@supabase/supabase-js"
import { Pool } from "pg"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey =
  process.env.NEXT_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY!

// Supabase JS client
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: { persistSession: false },
})

// Build pooler connection string from Supabase env vars — no direct db. host.
// Uses Supabase session pooler which works reliably on Vercel serverless.
function getConnectionString(): string {
  const ref = supabaseUrl.match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1]
  if (!ref) throw new Error("Cannot derive Supabase project ref from NEXT_PUBLIC_SUPABASE_URL")

  const pass = encodeURIComponent(process.env.SUPABASE_DB_PASSWORD || "postgres")

  return `postgresql://postgres.${ref}:${pass}@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true`
}

const pool = new Pool({
  connectionString: getConnectionString(),
  ssl: { rejectUnauthorized: false },
  max: 3,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
})

export async function query<T = any>(text: string, params?: any[]): Promise<T[]> {
  const result = await pool.query(text, params)
  return result.rows
}

export async function queryOne<T = any>(text: string, params?: any[]): Promise<T | null> {
  const rows = await query<T>(text, params)
  return rows[0] ?? null
}

// Export the getter, not the result of calling it, so no connection is opened at module load time.
export default pool
