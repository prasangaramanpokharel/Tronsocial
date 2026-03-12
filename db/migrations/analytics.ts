import type { Client } from "pg"

export async function up(client: Client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS account_analytics (
      id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      account_id      VARCHAR(255) NOT NULL,
      platform        VARCHAR(50)  NOT NULL,
      date            DATE         NOT NULL,
      followers_count INTEGER     NOT NULL DEFAULT 0,
      total_likes     INTEGER     NOT NULL DEFAULT 0,
      total_comments  INTEGER     NOT NULL DEFAULT 0,
      total_shares    INTEGER     NOT NULL DEFAULT 0,
      total_reach     INTEGER     NOT NULL DEFAULT 0,
      total_impressions INTEGER   NOT NULL DEFAULT 0,
      total_views     INTEGER     NOT NULL DEFAULT 0,
      engagement_rate DECIMAL(5,2) NOT NULL DEFAULT 0,
      profile_visits  INTEGER     NOT NULL DEFAULT 0,
      link_clicks     INTEGER     NOT NULL DEFAULT 0,
      fetched_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (account_id, date)
    )
  `)

  await client.query(`CREATE INDEX IF NOT EXISTS idx_account_analytics_account_id ON account_analytics(account_id)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_account_analytics_date       ON account_analytics(date)`)
}
