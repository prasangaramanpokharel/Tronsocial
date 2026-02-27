import { Client } from "pg"
import * as fs from "fs"
import * as path from "path"

const DROP_SQL = `
  DROP TABLE IF EXISTS storage_keys CASCADE;
  DROP TABLE IF EXISTS user_tokens CASCADE;
  DROP TABLE IF EXISTS post_stats CASCADE;
  DROP TABLE IF EXISTS account_analytics CASCADE;
  DROP TABLE IF EXISTS posts CASCADE;
  DROP TABLE IF EXISTS social_accounts CASCADE;
  DROP TABLE IF EXISTS users CASCADE;
`

const TABLES = ["users", "social_accounts", "posts", "post_stats", "account_analytics", "user_tokens", "storage_keys"]

async function getClient(): Promise<Client> {
  const client = new Client({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || "socialmate",
    ssl: process.env.DB_SSL_MODE === "require" ? { rejectUnauthorized: false } : false,
  })
  await client.connect()
  return client
}

async function runMigrate(clean: boolean) {
  const schemaPath = path.resolve(process.cwd(), "lib/schema.sql")
  const schema = fs.readFileSync(schemaPath, "utf-8")

  const client = await getClient()

  try {
    if (clean) {
      process.stdout.write("  Dropping existing tables... ")
      await client.query(DROP_SQL)
      console.log("done")
    }

    const statements = schema
      .split(";")
      .map((s) => s.trim())
      .filter((s) => s.length > 0)

    let passed = 0
    let failed = 0

    for (const stmt of statements) {
      const label = stmt.replace(/\s+/g, " ").slice(0, 72)
      try {
        await client.query(stmt)
        console.log(`  \x1b[32m✓\x1b[0m ${label}`)
        passed++
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        console.log(`  \x1b[31m✗\x1b[0m ${label}`)
        console.log(`    \x1b[31m${msg}\x1b[0m`)
        failed++
      }
    }

    console.log("")
    if (failed > 0) {
      console.log(`  Results: \x1b[32m${passed} passed\x1b[0m, \x1b[31m${failed} failed\x1b[0m`)
    } else {
      console.log(`  Results: \x1b[32m${passed} passed\x1b[0m, ${failed} failed`)
    }

    if (failed > 0) process.exit(1)
  } finally {
    await client.end()
  }
}

async function runStatus() {
  const client = await getClient()
  try {
    console.log(`  Checking tables in database: \x1b[36m${process.env.DB_NAME}\x1b[0m`)
    console.log("")
    for (const table of TABLES) {
      const result = await client.query(
        `SELECT EXISTS (
          SELECT FROM information_schema.tables
          WHERE table_schema = 'public' AND table_name = $1
        )`,
        [table]
      )
      const exists: boolean = result.rows[0]?.exists
      const icon = exists ? "\x1b[32m✓\x1b[0m" : "\x1b[31m✗\x1b[0m"
      const label = exists ? "\x1b[32mexists\x1b[0m" : "\x1b[31mmissing\x1b[0m"
      console.log(`  ${icon} ${table.padEnd(20)} ${label}`)
    }
    console.log("")
  } finally {
    await client.end()
  }
}

async function main() {
  const command = process.argv[2] || "migrate"

  console.log("")
  console.log(`\x1b[1mvibe-social migrate\x1b[0m — command: \x1b[36m${command}\x1b[0m`)
  console.log(`  host: ${process.env.DB_HOST}:${process.env.DB_PORT}  db: ${process.env.DB_NAME}  user: ${process.env.DB_USER}`)
  console.log("")

  if (command === "migrate") {
    await runMigrate(false)
  } else if (command === "clean") {
    await runMigrate(true)
  } else if (command === "status") {
    await runStatus()
  } else {
    console.error(`  Unknown command: "${command}"`)
    console.error("")
    console.error(`  Usage:`)
    console.error(`    npm run migrate              apply schema (idempotent, safe to re-run)`)
    console.error(`    npm run migrate:clean        drop all tables, then apply schema fresh`)
    console.error(`    npm run migrate:status       check which tables exist in the DB`)
    process.exit(1)
  }
}

main().catch((err) => {
  console.error("\x1b[31mFatal:\x1b[0m", err instanceof Error ? err.message : err)
  process.exit(1)
})
