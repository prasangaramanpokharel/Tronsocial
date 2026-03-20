import type { Client } from "pg"

export async function up(client: Client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS posts (
      id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id      UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      platform     VARCHAR(50)  NOT NULL,
      account_ids  TEXT[]       NOT NULL DEFAULT '{}',
      content      TEXT         NOT NULL,
      tags         TEXT[]       DEFAULT '{}',
      media_urls   TEXT[]       DEFAULT '{}',
      media_source VARCHAR(20)  DEFAULT 'local',
      scheduled_at TIMESTAMPTZ,
      status       VARCHAR(20)  NOT NULL DEFAULT 'draft'
                     CHECK (status IN ('draft', 'scheduled', 'processing', 'published', 'failed')),
      external_id  VARCHAR(255),
      qstash_message_id VARCHAR(255),
      error_message TEXT,
      published_at TIMESTAMPTZ,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_posts_external_id
      ON posts(external_id)
      WHERE external_id IS NOT NULL
  `)

  await client.query(`CREATE INDEX IF NOT EXISTS idx_posts_user_id     ON posts(user_id)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_posts_status       ON posts(status)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_posts_scheduled_at ON posts(scheduled_at)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_posts_qstash_message_id ON posts(qstash_message_id)`)

  await client.query(`
    CREATE TABLE IF NOT EXISTS post_stats (
      id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      post_id     UUID        NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      account_id  VARCHAR(255) NOT NULL,
      platform    VARCHAR(50)  NOT NULL,
      likes       INTEGER     NOT NULL DEFAULT 0,
      comments    INTEGER     NOT NULL DEFAULT 0,
      shares      INTEGER     NOT NULL DEFAULT 0,
      reach       INTEGER     NOT NULL DEFAULT 0,
      impressions INTEGER     NOT NULL DEFAULT 0,
      clicks      INTEGER     NOT NULL DEFAULT 0,
      saves       INTEGER     NOT NULL DEFAULT 0,
      fetched_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (post_id, account_id)
    )
  `)

  await client.query(`CREATE INDEX IF NOT EXISTS idx_post_stats_post_id    ON post_stats(post_id)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_post_stats_account_id ON post_stats(account_id)`)

  await client.query(`
    CREATE TABLE IF NOT EXISTS recurring_posts (
      id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id        UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      platform       VARCHAR(50)  NOT NULL,
      account_ids    TEXT[]       NOT NULL DEFAULT '{}',
      content        TEXT         NOT NULL,
      tags           TEXT[]       DEFAULT '{}',
      media_urls     TEXT[]       DEFAULT '{}',
      media_source   VARCHAR(20)  DEFAULT 'local',
      frequency      VARCHAR(20)  NOT NULL DEFAULT 'weekly'
                       CHECK (frequency IN ('daily', 'weekly', 'monthly')),
      interval_value INTEGER      NOT NULL DEFAULT 1,
      next_run_at    TIMESTAMPTZ,
      end_at         TIMESTAMPTZ,
      is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
      created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await client.query(`CREATE INDEX IF NOT EXISTS idx_recurring_posts_user_id  ON recurring_posts(user_id)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_recurring_posts_next_run ON recurring_posts(next_run_at)`)

  await client.query(`
    CREATE TABLE IF NOT EXISTS evergreen_queue (
      id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id          UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      post_id          UUID        NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      is_active        BOOLEAN     NOT NULL DEFAULT TRUE,
      last_recycled_at TIMESTAMPTZ,
      recycle_count    INTEGER     NOT NULL DEFAULT 0,
      created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (user_id, post_id)
    )
  `)

  await client.query(`CREATE INDEX IF NOT EXISTS idx_evergreen_queue_user_id ON evergreen_queue(user_id)`)
}
