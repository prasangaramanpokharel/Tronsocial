CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  avatar_url TEXT,
  role VARCHAR(20) NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin', 'member')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS social_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  account_id VARCHAR(255) UNIQUE NOT NULL,
  platform VARCHAR(50) NOT NULL CHECK (platform IN ('facebook', 'instagram', 'tiktok', 'whatsapp', 'youtube')),
  username VARCHAR(255) NOT NULL,
  display_name VARCHAR(255) NOT NULL,
  email VARCHAR(255),
  avatar_url TEXT,
  followers_count INTEGER NOT NULL DEFAULT 0,
  connection_status VARCHAR(20) NOT NULL DEFAULT 'connected' CHECK (connection_status IN ('connected', 'disconnected', 'testing', 'error')),
  access_token TEXT,
  refresh_token TEXT,
  token_expires_at TIMESTAMPTZ,
  page_id VARCHAR(255),
  connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_synced_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform VARCHAR(50) NOT NULL,
  account_ids TEXT[] NOT NULL DEFAULT '{}',
  content TEXT NOT NULL,
  tags TEXT[] DEFAULT '{}',
  media_urls TEXT[] DEFAULT '{}',
  media_source VARCHAR(20) DEFAULT 'local',
  scheduled_at TIMESTAMPTZ,
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'processing', 'published', 'failed')),
  external_id VARCHAR(255),
  error_message TEXT,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS post_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  account_id VARCHAR(255) NOT NULL,
  platform VARCHAR(50) NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  reach INTEGER NOT NULL DEFAULT 0,
  impressions INTEGER NOT NULL DEFAULT 0,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS account_analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id VARCHAR(255) NOT NULL,
  platform VARCHAR(50) NOT NULL,
  date DATE NOT NULL,
  followers_count INTEGER NOT NULL DEFAULT 0,
  total_likes INTEGER NOT NULL DEFAULT 0,
  total_comments INTEGER NOT NULL DEFAULT 0,
  total_shares INTEGER NOT NULL DEFAULT 0,
  total_reach INTEGER NOT NULL DEFAULT 0,
  total_impressions INTEGER NOT NULL DEFAULT 0,
  engagement_rate DECIMAL(5,2) NOT NULL DEFAULT 0,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(account_id, date)
);

CREATE INDEX IF NOT EXISTS idx_social_accounts_user_id ON social_accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_social_accounts_platform ON social_accounts(platform);

-- Ensure platform check constraint includes all supported platforms (idempotent)
ALTER TABLE social_accounts DROP CONSTRAINT IF EXISTS social_accounts_platform_check;
ALTER TABLE social_accounts ADD CONSTRAINT social_accounts_platform_check
  CHECK (platform IN ('facebook', 'instagram', 'tiktok', 'whatsapp', 'youtube'));
CREATE INDEX IF NOT EXISTS idx_posts_user_id ON posts(user_id);
CREATE INDEX IF NOT EXISTS idx_posts_status ON posts(status);
CREATE INDEX IF NOT EXISTS idx_posts_scheduled_at ON posts(scheduled_at);
CREATE INDEX IF NOT EXISTS idx_post_stats_post_id ON post_stats(post_id);
CREATE INDEX IF NOT EXISTS idx_post_stats_account_id ON post_stats(account_id);
CREATE INDEX IF NOT EXISTS idx_account_analytics_account_id ON account_analytics(account_id);
CREATE INDEX IF NOT EXISTS idx_account_analytics_date ON account_analytics(date);

-- ============================================================
-- IDEMPOTENT MIGRATIONS
-- ============================================================

-- Add tags column to posts if it doesn't exist yet
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'posts' AND column_name = 'tags'
  ) THEN
    ALTER TABLE posts ADD COLUMN tags TEXT[] DEFAULT '{}';
  END IF;
END $$;

-- Update platform check constraint to include youtube
DO $$
BEGIN
  ALTER TABLE social_accounts DROP CONSTRAINT IF EXISTS social_accounts_platform_check;
  ALTER TABLE social_accounts
    ADD CONSTRAINT social_accounts_platform_check
    CHECK (platform IN ('facebook', 'instagram', 'tiktok', 'youtube'));
EXCEPTION WHEN others THEN NULL;
END $$;

-- Add total_views column to account_analytics if it doesn't exist yet
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'account_analytics' AND column_name = 'total_views'
  ) THEN
    ALTER TABLE account_analytics ADD COLUMN total_views INTEGER NOT NULL DEFAULT 0;
  END IF;
END $$;

-- ============================================================
-- JWT TOKEN TRACKING
-- Stores the latest active JWT token per user.
-- On every login/register, the old token is replaced.
-- On every authenticated storage request, token is verified
-- against this table to reject stale/revoked tokens.
-- ============================================================
CREATE TABLE IF NOT EXISTS user_tokens (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token      TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id)  -- one active token per user at all times
);

CREATE INDEX IF NOT EXISTS idx_user_tokens_user_id ON user_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_user_tokens_token   ON user_tokens(token);

-- ============================================================
-- STORAGE KEYS
-- Each user gets a unique storage key that binds them to their
-- Azure Blob Storage path prefix:
--   storage/{user_full_name}/{platform}/filename
-- The key is required for every file upload and download.
-- Even admins cannot access another user's files because the
-- path is validated against the key owner's user_id.
-- ============================================================
CREATE TABLE IF NOT EXISTS storage_keys (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  key        VARCHAR(64) NOT NULL UNIQUE,   -- random hex key, e.g. "sk_abc123..."
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id)  -- one storage key per user
);

CREATE INDEX IF NOT EXISTS idx_storage_keys_user_id ON storage_keys(user_id);
CREATE INDEX IF NOT EXISTS idx_storage_keys_key     ON storage_keys(key);

DO $$
BEGIN
  ALTER TABLE users ALTER COLUMN avatar_url TYPE TEXT;
EXCEPTION WHEN others THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE social_accounts ALTER COLUMN avatar_url TYPE TEXT;
EXCEPTION WHEN others THEN NULL;
END $$;

-- Partial unique index on posts.external_id so we can ON CONFLICT upsert
-- external posts fetched from Facebook / other platforms.
-- NULL external_ids (drafts) are excluded from the constraint.
CREATE UNIQUE INDEX IF NOT EXISTS idx_posts_external_id
  ON posts(external_id)
  WHERE external_id IS NOT NULL;

-- Unique constraint on post_stats(post_id, account_id) for upsert support
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'post_stats_post_id_account_id_key'
  ) THEN
    ALTER TABLE post_stats
      ADD CONSTRAINT post_stats_post_id_account_id_key
      UNIQUE (post_id, account_id);
  END IF;
END $$;

-- ============================================================
-- SUBSCRIPTION SYSTEM
-- ============================================================

-- Plan definitions (e.g. Free, Pro, Team)
CREATE TABLE IF NOT EXISTS subscriptions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(100) NOT NULL UNIQUE,          -- "Free", "Pro", "Team"
  description TEXT,
  price       NUMERIC(10, 2) NOT NULL DEFAULT 0,     -- monthly price in NPR
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Individual feature definitions (name + gating endpoint slug)
CREATE TABLE IF NOT EXISTS features (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        VARCHAR(255) NOT NULL UNIQUE,          -- Human-readable label
  endpoint    VARCHAR(255) NOT NULL UNIQUE,          -- Machine key, e.g. "post:schedule"
  description TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Junction: which features belong to which subscription plan
CREATE TABLE IF NOT EXISTS subscription_features (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  feature_id      UUID NOT NULL REFERENCES features(id) ON DELETE CASCADE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (subscription_id, feature_id)
);

-- User ↔ plan enrollments (active subscription per user)
CREATE TABLE IF NOT EXISTS subscription_enrollments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE RESTRICT,
  enrolled_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ,                        -- NULL = no expiry (manual / lifetime)
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id)                                    -- one active plan per user
);

-- ============================================================
-- SUPPORT TICKET SYSTEM
-- ============================================================

CREATE TABLE IF NOT EXISTS tickets (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  issue      TEXT NOT NULL,
  type       VARCHAR(50) NOT NULL DEFAULT 'general'
               CHECK (type IN ('general', 'billing', 'technical', 'feature_request', 'abuse')),
  status     VARCHAR(20) NOT NULL DEFAULT 'open'
               CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  response   TEXT,                                    -- admin reply
  responded_by UUID REFERENCES users(id) ON DELETE SET NULL,
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ticket assignments: which admin is handling which ticket
CREATE TABLE IF NOT EXISTS ticket_assignments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id   UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  assigned_to UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (ticket_id)                                  -- one assignee per ticket
);

-- ============================================================
-- INDEXES FOR NEW TABLES
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_subscription_enrollments_user_id
  ON subscription_enrollments(user_id);
CREATE INDEX IF NOT EXISTS idx_subscription_enrollments_subscription_id
  ON subscription_enrollments(subscription_id);
CREATE INDEX IF NOT EXISTS idx_subscription_features_subscription_id
  ON subscription_features(subscription_id);
CREATE INDEX IF NOT EXISTS idx_subscription_features_feature_id
  ON subscription_features(feature_id);
CREATE INDEX IF NOT EXISTS idx_tickets_user_id
  ON tickets(user_id);
CREATE INDEX IF NOT EXISTS idx_tickets_status
  ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_type
  ON tickets(type);
CREATE INDEX IF NOT EXISTS idx_ticket_assignments_ticket_id
  ON ticket_assignments(ticket_id);
CREATE INDEX IF NOT EXISTS idx_ticket_assignments_assigned_to
  ON ticket_assignments(assigned_to);

-- ============================================================
-- DEFAULT SEED DATA (idempotent)
-- ============================================================

-- Add per-plan limits to subscriptions if they don't exist yet
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'subscriptions' AND column_name = 'post_limit'
  ) THEN
    ALTER TABLE subscriptions ADD COLUMN post_limit INTEGER NOT NULL DEFAULT 5;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'subscriptions' AND column_name = 'scheduled_limit'
  ) THEN
    ALTER TABLE subscriptions ADD COLUMN scheduled_limit INTEGER NOT NULL DEFAULT 0;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'subscriptions' AND column_name = 'account_limit'
  ) THEN
    ALTER TABLE subscriptions ADD COLUMN account_limit INTEGER NOT NULL DEFAULT 1;
  END IF;
END $$;

INSERT INTO subscriptions (name, description, price, sort_order, post_limit, scheduled_limit, account_limit)
VALUES
  ('Free',  'Basic plan — get started for free',         0,     1,  5,    0,    1),
  ('Pro',   'For professionals and growing creators',    2599,  2,  500,  200,  10),
  ('Team',  'For teams and agencies',                    6699,  3,  5000, 1000, 50)
ON CONFLICT (name) DO UPDATE
  SET post_limit      = EXCLUDED.post_limit,
      scheduled_limit = EXCLUDED.scheduled_limit,
      account_limit   = EXCLUDED.account_limit;

INSERT INTO features (name, endpoint, description)
VALUES
  ('Schedule Posts',          'post:schedule',         'Schedule posts to social accounts'),
  ('Publish Posts',           'post:publish',          'Immediately publish posts'),
  ('Analytics',               'analytics:view',        'View post and account analytics'),
  ('Inbox',                   'inbox:view',            'Access the social inbox'),
  ('Direct Messages',         'inbox:dm',              'Send and receive direct messages'),
  ('Multiple Accounts',       'accounts:multiple',     'Connect more than one social account'),
  ('Storage Upload',          'storage:upload',        'Upload media files to cloud storage'),
  ('Team Members',            'team:members',          'Invite and manage team members'),
  ('Advanced Analytics',      'analytics:advanced',    'Access advanced analytics reports'),
  ('Priority Support',        'support:priority',      'Priority ticket response')
ON CONFLICT (endpoint) DO NOTHING;

-- Seed subscription_features: Free gets post:publish only
-- Pro/Team get all features
-- (idempotent via ON CONFLICT DO NOTHING on the unique(subscription_id, feature_id) constraint)
DO $$
DECLARE
  v_free_id  UUID;
  v_pro_id   UUID;
  v_team_id  UUID;
  v_feat     RECORD;
BEGIN
  SELECT id INTO v_free_id  FROM subscriptions WHERE name = 'Free'  LIMIT 1;
  SELECT id INTO v_pro_id   FROM subscriptions WHERE name = 'Pro'   LIMIT 1;
  SELECT id INTO v_team_id  FROM subscriptions WHERE name = 'Team'  LIMIT 1;

  -- Free: only post:publish
  INSERT INTO subscription_features (subscription_id, feature_id)
  SELECT v_free_id, id FROM features WHERE endpoint = 'post:publish'
  ON CONFLICT DO NOTHING;

  -- Pro: all features
  FOR v_feat IN SELECT id FROM features LOOP
    INSERT INTO subscription_features (subscription_id, feature_id)
    VALUES (v_pro_id, v_feat.id)
    ON CONFLICT DO NOTHING;
  END LOOP;

  -- Team: all features
  FOR v_feat IN SELECT id FROM features LOOP
    INSERT INTO subscription_features (subscription_id, feature_id)
    VALUES (v_team_id, v_feat.id)
    ON CONFLICT DO NOTHING;
  END LOOP;
END $$;

-- ============================================================
-- NEW FEATURE MIGRATIONS (idempotent)
-- ============================================================

-- Add clicks column to post_stats
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'post_stats' AND column_name = 'clicks'
  ) THEN
    ALTER TABLE post_stats ADD COLUMN clicks INTEGER NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add saves column to post_stats
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'post_stats' AND column_name = 'saves'
  ) THEN
    ALTER TABLE post_stats ADD COLUMN saves INTEGER NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add profile_visits column to account_analytics
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'account_analytics' AND column_name = 'profile_visits'
  ) THEN
    ALTER TABLE account_analytics ADD COLUMN profile_visits INTEGER NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Add link_clicks column to account_analytics
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'account_analytics' AND column_name = 'link_clicks'
  ) THEN
    ALTER TABLE account_analytics ADD COLUMN link_clicks INTEGER NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Recurring post templates
CREATE TABLE IF NOT EXISTS recurring_posts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  platform      VARCHAR(50) NOT NULL,
  account_ids   TEXT[] NOT NULL DEFAULT '{}',
  content       TEXT NOT NULL,
  tags          TEXT[] DEFAULT '{}',
  media_urls    TEXT[] DEFAULT '{}',
  media_source  VARCHAR(20) DEFAULT 'local',
  frequency     VARCHAR(20) NOT NULL DEFAULT 'weekly'
                  CHECK (frequency IN ('daily', 'weekly', 'monthly')),
  interval_value INTEGER NOT NULL DEFAULT 1,
  next_run_at   TIMESTAMPTZ,
  end_at        TIMESTAMPTZ,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recurring_posts_user_id ON recurring_posts(user_id);
CREATE INDEX IF NOT EXISTS idx_recurring_posts_next_run ON recurring_posts(next_run_at);

-- Evergreen queue (marks posts for auto-recycling)
CREATE TABLE IF NOT EXISTS evergreen_queue (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id         UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  last_recycled_at TIMESTAMPTZ,
  recycle_count   INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, post_id)
);

CREATE INDEX IF NOT EXISTS idx_evergreen_queue_user_id ON evergreen_queue(user_id);

-- Social listening keywords
CREATE TABLE IF NOT EXISTS listening_keywords (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  keyword    VARCHAR(255) NOT NULL,
  platform   VARCHAR(50),   -- NULL = all platforms
  is_active  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, keyword)
);

CREATE INDEX IF NOT EXISTS idx_listening_keywords_user_id ON listening_keywords(user_id);

-- Social listening mentions (matched from post content + mock data)
CREATE TABLE IF NOT EXISTS listening_mentions (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  keyword_id UUID REFERENCES listening_keywords(id) ON DELETE SET NULL,
  platform   VARCHAR(50) NOT NULL,
  content    TEXT NOT NULL,
  author     VARCHAR(255),
  url        TEXT,
  sentiment  VARCHAR(20) NOT NULL DEFAULT 'neutral'
               CHECK (sentiment IN ('positive', 'neutral', 'negative')),
  found_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_listening_mentions_user_id ON listening_mentions(user_id);
CREATE INDEX IF NOT EXISTS idx_listening_mentions_keyword_id ON listening_mentions(keyword_id);
