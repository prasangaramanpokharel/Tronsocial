import type { Client } from "pg"

export async function up(client: Client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS payment_methods (
      id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      name       VARCHAR(100) NOT NULL,
      status     VARCHAR(20)  NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await client.query(`
    CREATE TABLE IF NOT EXISTS payment_manual (
      id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      payment_method_id UUID        NOT NULL UNIQUE REFERENCES payment_methods(id) ON DELETE CASCADE,
      qr_path           TEXT        NOT NULL,
      created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await client.query(`
    CREATE TABLE IF NOT EXISTS payments (
      id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id         UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      subscription_id UUID        NOT NULL REFERENCES subscriptions(id) ON DELETE RESTRICT,
      payment_method_id UUID      REFERENCES payment_methods(id) ON DELETE SET NULL,
      tx_id           VARCHAR(255),
      amount          NUMERIC(10,2) NOT NULL,
      image           TEXT,
      status          VARCHAR(20)  NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','success')),
      reviewed_by     UUID        REFERENCES users(id) ON DELETE SET NULL,
      reviewed_at     TIMESTAMPTZ,
      created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await client.query(`CREATE INDEX IF NOT EXISTS idx_payments_user_id         ON payments(user_id)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_payments_subscription_id ON payments(subscription_id)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_payments_status          ON payments(status)`)
}
