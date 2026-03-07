import { Pool } from "pg"

// Single connection string — works locally, on Vercel, and everywhere else.
// Set DATABASE_URL in your environment:
// postgresql://postgres:[PASSWORD]@db.[PROJECT].supabase.co:5432/postgres
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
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
