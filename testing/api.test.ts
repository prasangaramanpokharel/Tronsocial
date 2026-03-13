import { state, BASE } from "./helpers"
import { runDbTests } from "./db/db.test"
import { runAuthTests } from "./auth/auth.test"
import { runAccountsTests } from "./social/social.test"
import { runPostsTests } from "./posts/posts.test"
import { runPlansTests } from "./plans/plans.test"
import { runFeaturesTests } from "./features/features.test"
import { runAnalyticsTests } from "./analytics/analytics.test"
import { runInboxTests } from "./inbox/inbox.test"
import { runFonepayDetailsTests } from "./paymentMethod/fonepayDetails"
import { req, ok, fail } from "./helpers"

async function runUnauthTests() {
  console.log("\n\x1b[1m── Auth protection\x1b[0m")
  const savedCookie = state.cookie
  state.cookie = ""

  const endpoints = [
    ["GET", "/api/v1/auth/me"],
    ["GET", "/api/v1/posts"],
    ["GET", "/api/v1/social/accounts"],
    ["GET", "/api/v1/analytics?range=7d"],
    ["GET", "/api/v1/inbox"],
  ]

  for (const [method, path] of endpoints) {
    const res = await req(method, path, undefined, false)
    res.status === 401 ? ok(`${method} ${path} without auth → 401`) : fail(`${method} ${path} without auth`, `got ${res.status}`)
  }

  state.cookie = savedCookie
}

async function runLogoutTest() {
  console.log("\n\x1b[1m── Logout\x1b[0m")
  const res = await req("POST", "/api/v1/auth/logout")
  res.status === 200 ? ok("POST /auth/logout → 200") : fail("POST /auth/logout", `got ${res.status}`)

  const meAfter = await req("GET", "/api/v1/auth/me")
  meAfter.status === 401 ? ok("GET /auth/me after logout → 401") : fail("GET /auth/me after logout", `got ${meAfter.status}`)
}

async function main() {
  console.log("")
  console.log(`\x1b[1mvibe-social API tests\x1b[0m`)
  console.log(`  target: \x1b[36m${BASE}\x1b[0m`)

  await runDbTests()
  await runAuthTests()
  await runAccountsTests()
  await runPostsTests()
  await runPlansTests()
  await runFeaturesTests()
  await runAnalyticsTests()
  await runInboxTests()
  await runFonepayDetailsTests()
  await runUnauthTests()
  await runLogoutTest()

  console.log("")
  if (state.failed > 0) {
    console.log(`  Results: \x1b[32m${state.passed} passed\x1b[0m, \x1b[31m${state.failed} failed\x1b[0m`)
    process.exit(1)
  } else {
    console.log(`  Results: \x1b[32m${state.passed} passed\x1b[0m, 0 failed`)
  }
}

main().catch(err => {
  console.error("\x1b[31mFatal:\x1b[0m", err instanceof Error ? err.message : err)
  process.exit(1)
})
