/**
 * scripts/testconnection.ts
 * Run: npx tsx --env-file=.env scripts/testconnection.ts
 *
 * Tests:
 *  1. Required env vars present
 *  2. Supabase JS client reachable
 *  3. Postgres pooler connection (raw SQL)
 *  4. Core tables exist
 */

import { createClient } from "@supabase/supabase-js"
import { Pool } from "pg"

const REQUIRED_VARS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_ANON_KEY",
  "SUPABASE_DB_PASSWORD",
  "JWT_SECRET",
  "NEXT_PUBLIC_FACEBOOK_APP_ID",
  "FACEBOOK_APP_SECRET",
  "NEXT_PUBLIC_YOUTUBE_CLIENT_ID",
  "YOUTUBE_CLIENT_SECRET",
  "NEXT_PUBLIC_TIKTOK_CLIENT_KEY",
  "TIKTOK_CLIENT_SECRET",
  "MAIL_HOST",
  "MAIL_USER",
  "MAIL_PASS",
]

const CORE_TABLES = ["users", "social_accounts", "user_tokens", "storage_keys"]

function ok(msg: string) {
  console.log(`  ✓  ${msg}`)
}
function fail(msg: string) {
  console.error(`  ✗  ${msg}`)
}
function section(title: string) {
  console.log(`\n── ${title}`)
}

function getConnectionString(): string {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || ""
  const ref = supabaseUrl.match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1]
  if (!ref) throw new Error("Cannot derive project ref from NEXT_PUBLIC_SUPABASE_URL")

  const pass = encodeURIComponent(process.env.SUPABASE_DB_PASSWORD || "postgres")

  return `postgresql://postgres.${ref}:${pass}@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true`
}

async function main() {
  console.log("\n========================================")
  console.log("  Tronsocial — Production Readiness Check")
  console.log("========================================")

  let allPassed = true

  // ── 1. Env vars ──────────────────────────────────────
  section("1. Environment Variables")
  for (const key of REQUIRED_VARS) {
    if (process.env[key]) {
      ok(`${key}`)
    } else {
      fail(`${key} is MISSING`)
      allPassed = false
    }
  }

  // ── 2. Supabase JS client ────────────────────────────
  section("2. Supabase JS Client")
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
    const key = process.env.NEXT_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY!
    const sb = createClient(url, key, { auth: { persistSession: false } })
    // Simple health check — just selecting from a known table
    const { error } = await sb.from("users").select("id").limit(1)
    if (error && error.code !== "PGRST116") {
      // PGRST116 = table has RLS with no rows visible — still means connection works
      fail(`Supabase JS client error: ${error.message}`)
      allPassed = false
    } else {
      ok("Supabase JS client connected")
    }
  } catch (err: any) {
    fail(`Supabase JS client threw: ${err.message}`)
    allPassed = false
  }

  // ── 3. Postgres pooler (raw SQL) ─────────────────────
  section("3. Postgres Pooler Connection (raw SQL)")
  let pool: Pool | null = null
  try {
    const connStr = getConnectionString()
    console.log(`     Connecting to: ${connStr.replace(/:([^:@]+)@/, ":****@")}`)
    pool = new Pool({
      connectionString: connStr,
      ssl: { rejectUnauthorized: false },
      max: 1,
      connectionTimeoutMillis: 10000,
    })
    const result = await pool.query("SELECT version()")
    ok(`Connected — ${result.rows[0].version.split(" ").slice(0, 2).join(" ")}`)
  } catch (err: any) {
    fail(`Pooler connection failed: ${err.message}`)
    allPassed = false
  }

  // ── 4. Core tables ───────────────────────────────────
  section("4. Core Tables")
  if (pool) {
    for (const table of CORE_TABLES) {
      try {
        const r = await pool.query(
          `SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1`,
          [table]
        )
        if (parseInt(r.rows[0].count) > 0) {
          // Also get row count
          const cnt = await pool.query(`SELECT COUNT(*) FROM "${table}"`)
          ok(`${table.padEnd(20)} (${cnt.rows[0].count} rows)`)
        } else {
          fail(`Table "${table}" does NOT exist — run migrations`)
          allPassed = false
        }
      } catch (err: any) {
        fail(`${table}: ${err.message}`)
        allPassed = false
      }
    }
  } else {
    fail("Skipped — no DB connection")
    allPassed = false
  }

  // ── Summary ──────────────────────────────────────────
  console.log("\n========================================")
  if (allPassed) {
    console.log("  RESULT: ALL CHECKS PASSED — ready to deploy")
  } else {
    console.log("  RESULT: SOME CHECKS FAILED — fix above before deploying")
  }
  console.log("========================================\n")

  await pool?.end()
  process.exit(allPassed ? 0 : 1)
}

main().catch((err) => {
  console.error("Fatal:", err)
  process.exit(1)
})
