import type { Client } from "pg"

/**
 * Migration: Add encrypted token storage
 * Creates new columns for encrypted tokens while keeping plaintext for migration
 * 
 * Steps:
 * 1. Add new encrypted columns
 * 2. Run migration script to encrypt existing tokens
 * 3. Update application to use encrypted columns
 * 4. Drop plaintext columns (in follow-up migration)
 */

export async function up(client: Client) {
  // Add new encrypted token columns
  await client.query(`
    ALTER TABLE social_accounts
    ADD COLUMN IF NOT EXISTS access_token_encrypted TEXT,
    ADD COLUMN IF NOT EXISTS refresh_token_encrypted TEXT,
    ADD COLUMN IF NOT EXISTS token_encrypted_at TIMESTAMPTZ
  `)

  // Create index on encryption timestamp for migration tracking
  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_social_accounts_token_encrypted_at 
    ON social_accounts(token_encrypted_at)
  `)

  console.log('✓ Added encrypted token columns to social_accounts')
}

export async function down(client: Client) {
  await client.query(`
    ALTER TABLE social_accounts
    DROP COLUMN IF EXISTS access_token_encrypted,
    DROP COLUMN IF EXISTS refresh_token_encrypted,
    DROP COLUMN IF EXISTS token_encrypted_at
  `)

  console.log('✓ Rolled back encrypted token columns')
}
