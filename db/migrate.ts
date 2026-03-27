import { Client } from "pg"
import { up as usersUp } from "./migrations/users"
import { up as socialAccountsUp } from "./migrations/socialAccounts"
import { up as postsUp } from "./migrations/posts"
import { up as analyticsUp } from "./migrations/analytics"
import { up as subscriptionsUp } from "./migrations/subscriptions"
import { up as ticketsUp } from "./migrations/tickets"
import { up as listeningUp } from "./migrations/listening"
import { up as paymentsUp } from "./migrations/payments"
import { up as addViewsToPostStatsUp } from "./migrations/add_views_to_post_stats"
import { up as addPageMetadataUp } from "./migrations/add_page_metadata"
import { up as addPostInsightsFieldsUp } from "./migrations/add_post_insights_fields"

const migrations = [
  { name: "users", up: usersUp },
  { name: "socialAccounts", up: socialAccountsUp },
  { name: "posts", up: postsUp },
  { name: "analytics", up: analyticsUp },
  { name: "subscriptions", up: subscriptionsUp },
  { name: "tickets", up: ticketsUp },
  { name: "listening", up: listeningUp },
  { name: "payments", up: paymentsUp },
  { name: "add_views_to_post_stats", up: addViewsToPostStatsUp },
  { name: "add_page_metadata", up: addPageMetadataUp },
  { name: "add_post_insights_fields", up: addPostInsightsFieldsUp },
]

const dropOrder = [
  "listening_mentions",
  "listening_keywords",
  "ticket_assignments",
  "tickets",
  "payments",
  "payment_manual",
  "payment_methods",
  "subscription_enrollments",
  "subscription_features",
  "features",
  "subscriptions",
  "evergreen_queue",
  "recurring_posts",
  "post_stats",
  "posts",
  "account_analytics",
  "social_accounts",
  "storage_keys",
  "user_tokens",
  "users",
]

function connectionString(): string {
  const ref = process.env.NEXT_PUBLIC_SUPABASE_URL?.match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1]
  if (ref) {
    const pass = encodeURIComponent(process.env.SUPABASE_DB_PASSWORD || "postgres")
    return `postgresql://postgres.${ref}:${pass}@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true`
  }
  return process.env.DATABASE_URL!
}

async function getClient(): Promise<Client> {
  const client = new Client({
    connectionString: connectionString(),
    ssl: { rejectUnauthorized: false },
  })
  await client.connect()
  return client
}

async function runMigrate() {
  const client = await getClient()
  try {
    for (const migration of migrations) {
      await migration.up(client)
      process.stdout.write(`✓ ${migration.name}\n`)
    }
  } finally {
    await client.end()
  }
}

async function runClean() {
  const client = await getClient()
  try {
    for (const table of dropOrder) {
      await client.query(`DROP TABLE IF EXISTS ${table} CASCADE`)
      process.stdout.write(`✓ dropped ${table}\n`)
    }
  } finally {
    await client.end()
  }
}

async function runStatus() {
  const client = await getClient()
  try {
    for (const migration of migrations) {
      const res = await client.query(
        `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1`,
        [migration.name.replace(/([A-Z])/g, (m) => "_" + m.toLowerCase())]
      )
      const exists = res.rows.length > 0 ? "✓" : "✗"
      process.stdout.write(`${exists} ${migration.name}\n`)
    }
  } finally {
    await client.end()
  }
}

const command = process.argv[2] || "migrate"

if (command === "migrate") {
  runMigrate().catch(err => { process.stderr.write(String(err) + "\n"); process.exit(1) })
} else if (command === "clean") {
  runClean().catch(err => { process.stderr.write(String(err) + "\n"); process.exit(1) })
} else if (command === "status") {
  runStatus().catch(err => { process.stderr.write(String(err) + "\n"); process.exit(1) })
} else {
  process.stderr.write(`Unknown command: ${command}\n`)
  process.exit(1)
}
