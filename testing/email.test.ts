/**
 * Email service tests
 * Run: npx tsx --env-file=.env testing/email.test.ts
 *
 * Sends one real email per template to MAIL_USER (self-test).
 * Requires SMTP env vars to be set in .env
 */

import {
  sendWelcomeEmail,
  sendLoginNotificationEmail,
  sendSubscriptionEmail,
  sendSubscriptionExpiredEmail,
  sendPasswordResetEmail,
} from "../services/email/smtp"

const TO = process.env.MAIL_USER ?? ""

let passed = 0
let failed = 0

function ok(label: string) {
  console.log(`  \x1b[32m✓\x1b[0m ${label}`)
  passed++
}

function fail(label: string, reason?: string) {
  console.log(`  \x1b[31m✗\x1b[0m ${label}`)
  if (reason) console.log(`    \x1b[2m${reason}\x1b[0m`)
  failed++
}

async function run(label: string, fn: () => Promise<void>) {
  try {
    await fn()
    ok(label)
  } catch (e) {
    fail(label, e instanceof Error ? e.message : String(e))
  }
}

async function checkEnv() {
  console.log("\n\x1b[1m── Environment\x1b[0m")
  const required = ["MAIL_HOST", "MAIL_PORT", "MAIL_USER", "MAIL_PASS", "MAIL_FROM"]
  for (const key of required) {
    process.env[key] ? ok(`${key} is set`) : fail(`${key} missing`)
  }
}

async function checkTemplates() {
  console.log("\n\x1b[1m── Templates (file existence)\x1b[0m")
  const { existsSync } = await import("fs")
  const { join } = await import("path")
  const dir = join(process.cwd(), "public", "email", "templates")
  const templates = ["signup", "login", "subscription", "expired", "reset"]
  for (const t of templates) {
    const file = join(dir, `${t}.html`)
    existsSync(file) ? ok(`${t}.html exists`) : fail(`${t}.html missing`)
  }
}

async function sendEmails() {
  if (!TO) {
    fail("Send tests skipped — MAIL_USER not set")
    return
  }

  console.log(`\n\x1b[1m── Send (→ ${TO})\x1b[0m`)

  await run("sendWelcomeEmail", () =>
    sendWelcomeEmail(TO, "Test User")
  )

  await run("sendLoginNotificationEmail", () =>
    sendLoginNotificationEmail(TO, "Test User")
  )

  await run("sendSubscriptionEmail (Pro)", () =>
    sendSubscriptionEmail(TO, "Test User", "Pro")
  )

  await run("sendSubscriptionExpiredEmail (Pro)", () =>
    sendSubscriptionExpiredEmail(TO, "Test User", "Pro")
  )

  await run("sendPasswordResetEmail", () =>
    sendPasswordResetEmail(TO, "https://vibesocial.app/reset?token=test123")
  )
}

async function main() {
  console.log("\n\x1b[1mEmail service tests\x1b[0m")
  console.log(`  smtp: \x1b[36m${process.env.MAIL_HOST}:${process.env.MAIL_PORT}\x1b[0m`)

  await checkEnv()
  await checkTemplates()
  await sendEmails()

  console.log("")
  if (failed > 0) {
    console.log(`  Results: \x1b[32m${passed} passed\x1b[0m, \x1b[31m${failed} failed\x1b[0m`)
    process.exit(1)
  } else {
    console.log(`  Results: \x1b[32m${passed} passed\x1b[0m, 0 failed`)
  }
}

main().catch((err) => {
  console.error("\x1b[31mFatal:\x1b[0m", err instanceof Error ? err.message : err)
  process.exit(1)
})
