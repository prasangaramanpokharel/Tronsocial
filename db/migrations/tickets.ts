import type { Client } from "pg"

export async function up(client: Client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS tickets (
      id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id      UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      issue        TEXT        NOT NULL,
      type         VARCHAR(50) NOT NULL DEFAULT 'general'
                     CHECK (type IN ('general', 'billing', 'technical', 'feature_request', 'abuse')),
      status       VARCHAR(20) NOT NULL DEFAULT 'open'
                     CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
      response     TEXT,
      responded_by UUID        REFERENCES users(id) ON DELETE SET NULL,
      responded_at TIMESTAMPTZ,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)

  await client.query(`
    CREATE TABLE IF NOT EXISTS ticket_assignments (
      id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
      ticket_id   UUID        NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
      assigned_to UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (ticket_id)
    )
  `)

  await client.query(`CREATE INDEX IF NOT EXISTS idx_tickets_user_id               ON tickets(user_id)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_tickets_status                ON tickets(status)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_tickets_type                  ON tickets(type)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_ticket_assignments_ticket_id  ON ticket_assignments(ticket_id)`)
  await client.query(`CREATE INDEX IF NOT EXISTS idx_ticket_assignments_assigned_to ON ticket_assignments(assigned_to)`)
}
