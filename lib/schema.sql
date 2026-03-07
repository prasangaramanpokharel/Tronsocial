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
