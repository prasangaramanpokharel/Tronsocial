import type { Client } from "pg"

export async function up(client: Client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS subscriptions (
      id          UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
      name        VARCHAR(100)  NOT NULL UNIQUE,
      description TEXT,
      price       NUMERIC(10,2) NOT NULL DEFAULT 0,
      post_limit       INTEGER  NOT NULL DEFAULT 5,
      scheduled_limit  INTEGER  NOT NULL DEFAULT 0,
      account_limit    INTEGER  NOT NULL DEFAULT 1,
      is_active   BOOLEAN       NOT NULL DEFAULT TRUE,
      sort_order  INTEGER       NOT NULL DEFAULT 0,
      created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
      updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
    )
  `)

  await client.query(`
    CREATE TABLE IF NOT EXISTS features (
      id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      name        VARCHAR(255) NOT NULL UNIQUE,
      endpoint    VARCHAR(255) NOT NULL UNIQUE,
      description TEXT,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await client.query(`
    CREATE TABLE IF NOT EXISTS subscription_features (
      id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
      feature_id      UUID NOT NULL REFERENCES features(id) ON DELETE CASCADE,
      created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (subscription_id, feature_id)
    )
  `)

  await client.query(`
    CREATE TABLE IF NOT EXISTS subscription_enrollments (
      id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id         UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subscription_id UUID        NOT NULL REFERENCES subscriptions(id) ON DELETE RESTRICT,
      enrolled_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at      TIMESTAMPTZ,
      is_active       BOOLEAN     NOT NULL DEFAULT TRUE,
      created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (user_id)
    )
  `)

  await client.query(`CREATE INDEX IF NOT EXISTS idx_subscription_enrollments_user_id         ON subscription_enrollments(user_id)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_subscription_enrollments_subscription_id ON subscription_enrollments(subscription_id)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_subscription_features_subscription_id    ON subscription_features(subscription_id)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_subscription_features_feature_id         ON subscription_features(feature_id)`)

  await client.query(`
    INSERT INTO subscriptions (name, description, price, sort_order, post_limit, scheduled_limit, account_limit)
    VALUES
      ('Free', 'Basic plan — get started for free',       0,      1,  5,    0,   1),
      ('Pro',  'For professionals and growing creators',  5000,   2,  50,   50,  5),
      ('Team', 'For teams and agencies',                  15000,  3,  500,  200, 20)
    ON CONFLICT (name) DO UPDATE SET
      price           = EXCLUDED.price,
      post_limit      = EXCLUDED.post_limit,
      scheduled_limit = EXCLUDED.scheduled_limit,
      account_limit   = EXCLUDED.account_limit
  `)

  await client.query(`
    INSERT INTO features (name, endpoint, description)
    VALUES
      ('Schedule Posts',     'post:schedule',      'Schedule posts to social accounts'),
      ('Publish Posts',      'post:publish',       'Immediately publish posts'),
      ('Analytics',          'analytics:view',     'View post and account analytics'),
      ('Inbox',              'inbox:view',          'Access the social inbox'),
      ('Direct Messages',    'inbox:dm',           'Send and receive direct messages'),
      ('Multiple Accounts',  'accounts:multiple',  'Connect more than one social account'),
      ('Storage Upload',     'storage:upload',     'Upload media files to cloud storage'),
      ('Team Members',       'team:members',       'Invite and manage team members'),
      ('Advanced Analytics', 'analytics:advanced', 'Access advanced analytics reports'),
      ('Priority Support',   'support:priority',   'Priority ticket response')
    ON CONFLICT (endpoint) DO NOTHING
  `)

  await client.query(`
    DO $$
    DECLARE
      v_free_id UUID;
      v_pro_id  UUID;
      v_team_id UUID;
      v_feat    RECORD;
    BEGIN
      SELECT id INTO v_free_id FROM subscriptions WHERE name = 'Free' LIMIT 1;
      SELECT id INTO v_pro_id  FROM subscriptions WHERE name = 'Pro'  LIMIT 1;
      SELECT id INTO v_team_id FROM subscriptions WHERE name = 'Team' LIMIT 1;

      INSERT INTO subscription_features (subscription_id, feature_id)
        SELECT v_free_id, id FROM features WHERE endpoint = 'post:publish'
        ON CONFLICT DO NOTHING;

      FOR v_feat IN SELECT id FROM features LOOP
        INSERT INTO subscription_features (subscription_id, feature_id)
          VALUES (v_pro_id, v_feat.id) ON CONFLICT DO NOTHING;
        INSERT INTO subscription_features (subscription_id, feature_id)
          VALUES (v_team_id, v_feat.id) ON CONFLICT DO NOTHING;
      END LOOP;
    END $$
  `)
}
