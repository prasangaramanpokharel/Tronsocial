import { Pool } from "pg"

// Derive the Postgres host from NEXT_PUBLIC_SUPABASE_URL.
// e.g. https://ybjanwemycpgjoclnwvg.supabase.co → db.ybjanwemycpgjoclnwvg.supabase.co
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
const dbHost = supabaseUrl
  ? `db.${supabaseUrl.replace(/^https?:\/\//, "")}`
  : (process.env.DB_HOST ?? "localhost")

const pool = new Pool({
  host: dbHost,
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER ?? "postgres",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME ?? "postgres",
  ssl: { rejectUnauthorized: false },
})

export async function query<T = any>(text: string, params?: any[]): Promise<T[]> {
  const result = await pool.query(text, params)
  return result.rows
}

export async function queryOne<T = any>(text: string, params?: any[]): Promise<T | null> {
  const rows = await query<T>(text, params)
  return rows[0] ?? null
}

export default pool
