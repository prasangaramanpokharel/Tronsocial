import type { Client } from "pg"

export async function up(client: Client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS social_accounts (
      id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id           UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      account_id        VARCHAR(255) UNIQUE NOT NULL,
      platform          VARCHAR(50)  NOT NULL
                          CHECK (platform IN ('facebook', 'instagram', 'tiktok', 'youtube')),
      username          VARCHAR(255) NOT NULL,
      display_name      VARCHAR(255) NOT NULL,
      email             VARCHAR(255),
      avatar_url        TEXT,
      followers_count   INTEGER     NOT NULL DEFAULT 0,
      connection_status VARCHAR(20)  NOT NULL DEFAULT 'connected'
                          CHECK (connection_status IN ('connected', 'disconnected', 'testing', 'error')),
      access_token      TEXT,
      refresh_token     TEXT,
      token_expires_at  TIMESTAMPTZ,
      page_id           VARCHAR(255),
      connected_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_synced_at    TIMESTAMPTZ
    )
  `)

  await client.query(`CREATE INDEX IF NOT EXISTS idx_social_accounts_user_id ON social_accounts(user_id)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_social_accounts_platform ON social_accounts(platform)`)
}
