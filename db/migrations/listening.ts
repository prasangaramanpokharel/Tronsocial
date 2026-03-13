import type { Client } from "pg"

export async function up(client: Client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS listening_keywords (
      id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      keyword    VARCHAR(255) NOT NULL,
      platform   VARCHAR(50),
      is_active  BOOLEAN     NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (user_id, keyword)
    )
  `)

  await client.query(`
    CREATE TABLE IF NOT EXISTS listening_mentions (
      id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      keyword_id UUID        REFERENCES listening_keywords(id) ON DELETE SET NULL,
      platform   VARCHAR(50) NOT NULL,
      content    TEXT        NOT NULL,
      author     VARCHAR(255),
      url        TEXT,
      sentiment  VARCHAR(20) NOT NULL DEFAULT 'neutral'
                   CHECK (sentiment IN ('positive', 'neutral', 'negative')),
      found_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await client.query(`CREATE INDEX IF NOT EXISTS idx_listening_keywords_user_id  ON listening_keywords(user_id)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_listening_mentions_user_id  ON listening_mentions(user_id)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_listening_mentions_keyword_id ON listening_mentions(keyword_id)`)
}
