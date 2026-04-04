import type { Client } from "pg"

export async function up(client: Client) {
  await client.query(`
    ALTER TABLE social_accounts
    ADD COLUMN IF NOT EXISTS website TEXT,
    ADD COLUMN IF NOT EXISTS category VARCHAR(255),
    ADD COLUMN IF NOT EXISTS verification_status VARCHAR(50),
    ADD COLUMN IF NOT EXISTS media_count INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS fan_count INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS phone VARCHAR(20),
    ADD COLUMN IF NOT EXISTS location_street TEXT,
    ADD COLUMN IF NOT EXISTS location_city TEXT,
    ADD COLUMN IF NOT EXISTS location_zip VARCHAR(10),
    ADD COLUMN IF NOT EXISTS location_country VARCHAR(100)
  `)
}
