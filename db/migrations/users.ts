import type { Client } from "pg"

export async function up(client: Client) {
  await client.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`)

  await client.query(`
    CREATE TABLE IF NOT EXISTS users (
      id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      email         VARCHAR(255) UNIQUE NOT NULL,
      name          VARCHAR(255) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      avatar_url    TEXT,
      role          VARCHAR(20)  NOT NULL DEFAULT 'owner'
                      CHECK (role IN ('owner', 'admin', 'member')),
      created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await client.query(`
    CREATE TABLE IF NOT EXISTS user_tokens (
      id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token      TEXT NOT NULL,
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (user_id)
    )
  `)

  await client.query(`CREATE INDEX IF NOT EXISTS idx_user_tokens_user_id ON user_tokens(user_id)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_user_tokens_token   ON user_tokens(token)`)

  await client.query(`
    CREATE TABLE IF NOT EXISTS storage_keys (
      id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      key        VARCHAR(64) NOT NULL UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (user_id)
    )
  `)

  await client.query(`CREATE INDEX IF NOT EXISTS idx_storage_keys_user_id ON storage_keys(user_id)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_storage_keys_key     ON storage_keys(key)`)
}
