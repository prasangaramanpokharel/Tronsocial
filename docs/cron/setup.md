# Cron Jobs — Setup & Reference

## Environment Variables

| Variable | Description |
|---|---|
| `CRON_SECRET` | Shared secret used to authenticate all cron requests. Generate with `openssl rand -hex 32`. |
| `NEXT_PUBLIC_APP_URL` | Full public URL of the deployment (e.g. `https://your-app.vercel.app`). Used to resolve relative media URLs during post execution. |

Both must be set in **Vercel → Project → Settings → Environment Variables**.

---

## Vercel Cron Configuration (`vercel.json`)

Vercel calls each path via `GET` with the header `Authorization: Bearer <CRON_SECRET>`.

```json
{
  "crons": [
    { "path": "/api/cron",                    "schedule": "*/15 * * * *" },
    { "path": "/api/v1/cron/reset",           "schedule": "0 * * * *"   },
    { "path": "/api/v1/cron/sync-stats",      "schedule": "0 */6 * * *" },
    { "path": "/api/v1/cron/sync-analytics",  "schedule": "0 2 * * *"   }
  ]
}
```

> Vercel cron jobs are only invoked on the **Production** deployment. They do not run on Preview deployments.

---

## Jobs

### `/api/cron` — Post Scheduler
**Schedule:** every 15 minutes

Picks up to 100 posts with `status = 'scheduled'` and `scheduled_at <= NOW()`, atomically marks them `processing` using `FOR UPDATE SKIP LOCKED` to prevent double-processing across concurrent invocations, then publishes each one via the platform adapter.

### `/api/v1/cron/reset` — Stuck Post Reset
**Schedule:** every hour

Resets any post stuck in `processing` for more than 10 minutes back to `scheduled` so the scheduler will retry it.

### `/api/v1/cron/sync-stats` — Post Stats Sync
**Schedule:** every 6 hours

Fetches likes, comments, shares, reach, and impressions for all published posts from the last 90 days across Facebook, Instagram, and TikTok, and upserts results into `post_stats`.

### `/api/v1/cron/sync-analytics` — Account Analytics Sync
**Schedule:** daily at 02:00 UTC

Fetches 30-day aggregate analytics and follower counts for all connected accounts across Facebook, Instagram, TikTok, and YouTube. For YouTube, the stored refresh token is exchanged for a new access token before each call.

---

## Authentication

All cron endpoints accept the secret via either header:

```
Authorization: Bearer <CRON_SECRET>
x-cron-secret: <CRON_SECRET>
```

Vercel sends `Authorization: Bearer <CRON_SECRET>` automatically when `CRON_SECRET` is set in environment variables.

---

## Manual Triggering

```bash
curl -X GET https://your-app.vercel.app/api/cron \
  -H "Authorization: Bearer <CRON_SECRET>"

curl -X GET https://your-app.vercel.app/api/v1/cron/sync-stats \
  -H "Authorization: Bearer <CRON_SECRET>"

curl -X GET https://your-app.vercel.app/api/v1/cron/sync-analytics \
  -H "Authorization: Bearer <CRON_SECRET>"

curl -X GET https://your-app.vercel.app/api/v1/cron/reset \
  -H "Authorization: Bearer <CRON_SECRET>"
```

---

## Vercel Dashboard

Monitor cron execution logs at:  
**Vercel → Project → Logs → filter by `/api/cron`**

Each invocation logs the response body — check `synced`, `failed`, `published`, and `processed` fields to verify correct operation.
