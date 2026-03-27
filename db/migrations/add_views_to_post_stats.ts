import type { Client } from "pg"

export async function up(client: Client) {
  // Add views column to post_stats if it doesn't exist
  await client.query(`
    ALTER TABLE post_stats
    ADD COLUMN IF NOT EXISTS views INTEGER NOT NULL DEFAULT 0
  `)
}
