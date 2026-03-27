import type { Client } from "pg"

export async function up(client: Client) {
  await client.query(`
    ALTER TABLE post_stats
    ADD COLUMN IF NOT EXISTS media_url TEXT,
    ADD COLUMN IF NOT EXISTS thumbnail_url TEXT,
    ADD COLUMN IF NOT EXISTS saved INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS total_interactions INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS external_id VARCHAR(255)
  `)
}
