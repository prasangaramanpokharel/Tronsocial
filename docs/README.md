# Tronsocial

All-in-one social media management platform. Schedule, publish, and analyze content across Instagram, TikTok, YouTube, and Facebook from a single dashboard.

**✅ Production Ready - Comprehensive Module Resolution Fixed**

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 15 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS + shadcn/ui |
| Database | PostgreSQL (`pg`) |
| Auth | JWT (jose) + bcrypt |
| Scheduling | Vercel Cron Jobs |
| File Storage | Azure Blob Storage |
| Deployment | Vercel |

---

## Prerequisites

Before you begin, make sure you have:

- **Node.js** v20 or later
- **npm** v10 or later
- **PostgreSQL** v14 or later (local or hosted)
- A **Vercel** account (for deployment)

---

## Local Setup

### 1. Clone the repository

```bash
git clone https://github.com/your-org/vibe-social.git
cd vibe-social
```

### 2. Install dependencies

```bash
npm install
```

### 3. Create your environment file

Copy the example below into a new file named `.env` at the project root:

```env
# ── Database ──────────────────────────────────────────────────────────────────
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_password
DB_NAME=socialmate
DB_SSL_MODE=        # set to "require" for hosted DBs (e.g. Supabase, Railway)

# ── Auth ──────────────────────────────────────────────────────────────────────
JWT_SECRET=change_me_to_a_long_random_string

# ── Cron ──────────────────────────────────────────────────────────────────────
# Generate with: openssl rand -hex 32
CRON_SECRET=change_me_to_a_long_random_string

# ── Azure Blob Storage ────────────────────────────────────────────────────────
AZURE_STORAGE_CONNECTION_STRING=DefaultEndpointsProtocol=https;AccountName=...
AZURE_STORAGE_CONTAINER=uploads

# ── Social Platform OAuth ─────────────────────────────────────────────────────
FACEBOOK_APP_ID=
FACEBOOK_APP_SECRET=
INSTAGRAM_CLIENT_ID=
INSTAGRAM_CLIENT_SECRET=
YOUTUBE_CLIENT_ID=
YOUTUBE_CLIENT_SECRET=

# ── App URL ───────────────────────────────────────────────────────────────────
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 4. Create the database

```bash
# Using psql — create the database first
psql -U postgres -c "CREATE DATABASE socialmate;"
```

### 5. Run migrations

Applies the full schema (idempotent — safe to re-run):

```bash
npm run migrate
```

Verify all tables were created:

```bash
npm run migrate:status
```

### 6. Seed demo user (optional)

Creates a demo account for local testing:

```bash
npm run seed
```

Demo credentials:

```
email:    demo@vibesocial.app
password: Demo1234!
```

### 7. Start the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Database Scripts

| Command | Description |
|---|---|
| `npm run migrate` | Apply schema — safe to re-run, does not drop data |
| `npm run migrate:clean` | Drop all tables, then re-apply schema from scratch |
| `npm run migrate:status` | Check which tables exist in the database |
| `npm run seed` | Insert a demo user into the database |

---

## Cron (Local Dev Only)

For local development you can run the scheduler as a background process using `node-cron`:

```bash
npm run cron
```

This starts two jobs:

| Job | Schedule | Description |
|---|---|---|
| Publish due posts | every minute | Claims and publishes all scheduled posts |
| Reset stuck posts | every 10 min | Moves posts stuck in `processing` back to `scheduled` |

> **Note:** This process must be running alongside `npm run dev` for scheduled posts to be published locally. On Vercel, cron jobs are handled automatically — see the Deployment section below.

---

## Deployment (Vercel)

### 1. Push to GitHub and import the project in Vercel

Connect your repository at [vercel.com/new](https://vercel.com/new).

### 2. Set environment variables

In **Vercel → Project → Settings → Environment Variables**, add every key from your `.env` file. The most critical ones:

| Variable | Notes |
|---|---|
| `DB_HOST` | Your hosted Postgres host |
| `DB_PORT` | Usually `5432` |
| `DB_USER` | Database user |
| `DB_PASSWORD` | Database password |
| `DB_NAME` | Database name |
| `DB_SSL_MODE` | Set to `require` for hosted DBs |
| `JWT_SECRET` | Long random string |
| `CRON_SECRET` | Long random string — must match what Vercel sends |
| `AZURE_STORAGE_CONNECTION_STRING` | Azure Blob Storage connection string |
| `AZURE_STORAGE_CONTAINER` | Azure container name |
| `NEXT_PUBLIC_APP_URL` | Your production URL e.g. `https://vibesocial.app` |

Generate secrets securely:

```bash
openssl rand -hex 32
```

### 3. Run migrations against your production database

```bash
DB_HOST=your-prod-host DB_PASSWORD=your-prod-pass DB_SSL_MODE=require npm run migrate
```

Or set your `.env` to point at production temporarily, run the migrate, then revert.

### 4. Deploy

Push to `main` — Vercel builds and deploys automatically.

### 5. Cron jobs on Vercel

`vercel.json` configures two cron jobs that Vercel calls automatically:

```json
{
  "crons": [
    { "path": "/api/v1/cron/run",   "schedule": "* * * * *"    },
    { "path": "/api/v1/cron/reset", "schedule": "*/10 * * * *" }
  ]
}
```

Vercel sends `Authorization: Bearer <CRON_SECRET>` with each call. Both routes reject requests without a valid secret.

**To verify cron is working after deploy:**
- Go to **Vercel Dashboard → Logs**
- Filter by `/api/v1/cron/run`
- You should see a `200` response every minute

If you see `401`, the `CRON_SECRET` environment variable is missing or mismatched.

---

## Project Structure

```
app/
  (home)/           # Public landing pages (layout with navbar + footer)
    terms/          # /terms — Terms and Conditions
    privacy/        # /privacy — Privacy Policy
  (auth)/           # Login and register pages
  dashboard/        # Protected app pages
  api/v1/           # REST API routes
    auth/           # login, register, logout, me
    posts/          # CRUD for scheduled posts
    social/         # Connected social accounts
    cron/           # run (every minute), reset (every 10 min)
    storage/        # File upload and retrieval
    inbox/          # DMs and comment inbox

components/
  landing/          # Landing page sections (header, hero, footer, etc.)
  ui/               # shadcn/ui primitives

lib/
  db.ts             # PostgreSQL pool
  schema.sql        # Full database schema

services/
  cron/
    scheduler.ts    # runScheduler() + resetStuckPosts()
    execute.ts      # executePost() — platform adapters

scripts/
  migrate.ts        # Database migration runner
  seed-demo-user.ts # Demo user seeder
  run-cron.ts       # Local node-cron runner (dev only)
```

---

## Available Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start development server at localhost:3000 |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run migrate` | Apply database schema |
| `npm run migrate:clean` | Drop all tables and re-apply schema |
| `npm run migrate:status` | Check database table status |
| `npm run seed` | Seed demo user |
| `npm run cron` | Run scheduler locally (dev only) |

---

## License

Private — all rights reserved.
# Force deployment with webpack fixes
