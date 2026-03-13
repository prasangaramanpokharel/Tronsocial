import { Client } from "pg"

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:3000"

let passed = 0
let failed = 0
let cookie = ""

function ok(label: string) {
  console.log(`  \x1b[32m✓\x1b[0m ${label}`)
  passed++
}

function fail(label: string, reason?: string) {
  console.log(`  \x1b[31m✗\x1b[0m ${label}`)
  if (reason) console.log(`    \x1b[2m${reason}\x1b[0m`)
  failed++
}

function newClient(): Client {
  return new Client({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || "SMMAssistant",
    ssl: process.env.DB_SSL_MODE === "require" ? { rejectUnauthorized: false } : false,
  })
}

async function req(
  method: string,
  path: string,
  body?: unknown,
  withCookie = true
): Promise<{ status: number; data: Record<string, unknown>; headers: Headers }> {
  const headers: Record<string, string> = { "Content-Type": "application/json" }
  if (withCookie && cookie) headers["Cookie"] = cookie
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const setCookie = res.headers.get("set-cookie")
  if (setCookie) cookie = setCookie.split(";")[0]
  const data = await res.json().catch(() => ({}))
  return { status: res.status, data: data as Record<string, unknown>, headers: res.headers }
}

async function dbStatus() {
  console.log("\n\x1b[1m── Database connectivity\x1b[0m")
  const client = newClient()
  try {
    await client.connect()
    const tables = ["users", "social_accounts", "posts", "post_stats"]
    for (const t of tables) {
      const r = await client.query(
        "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_schema='public' AND table_name=$1)",
        [t]
      )
      r.rows[0]?.exists ? ok(`table ${t} exists`) : fail(`table ${t} missing`)
    }
  } catch (e) {
    fail("DB connection", e instanceof Error ? e.message : String(e))
  } finally {
    await client.end().catch(() => {})
  }
}

async function runAuthTests() {
  console.log("\n\x1b[1m── Auth\x1b[0m")

  const email = `test_${Date.now()}@example.com`
  const password = "Test1234!"

  const reg = await req("POST", "/api/v1/auth/register", { name: "Test User", email, password }, false)
  reg.status === 201 ? ok("POST /auth/register → 201") : fail("POST /auth/register", `got ${reg.status}: ${JSON.stringify(reg.data)}`)

  const dup = await req("POST", "/api/v1/auth/register", { name: "Test User", email, password }, false)
  dup.status === 409 ? ok("POST /auth/register duplicate → 409") : fail("POST /auth/register duplicate", `got ${dup.status}`)

  const bad = await req("POST", "/api/v1/auth/login", { email, password: "wrong" }, false)
  bad.status === 401 ? ok("POST /auth/login wrong password → 401") : fail("POST /auth/login wrong password", `got ${bad.status}`)

  const login = await req("POST", "/api/v1/auth/login", { email, password }, false)
  login.status === 200 && login.data.user ? ok("POST /auth/login → 200 with user") : fail("POST /auth/login", `got ${login.status}: ${JSON.stringify(login.data)}`)

  const me = await req("GET", "/api/v1/auth/me")
  me.status === 200 && me.data.email === email ? ok("GET /auth/me → 200 correct user") : fail("GET /auth/me", `got ${me.status}: ${JSON.stringify(me.data)}`)

  const patch = await req("PATCH", "/api/v1/auth/me", { name: "Updated Name" })
  patch.status === 200 ? ok("PATCH /auth/me name → 200") : fail("PATCH /auth/me name", `got ${patch.status}: ${JSON.stringify(patch.data)}`)

  const meAfter = await req("GET", "/api/v1/auth/me")
  meAfter.data.name === "Updated Name" ? ok("GET /auth/me reflects updated name") : fail("GET /auth/me updated name", JSON.stringify(meAfter.data))
}

async function runAccountsTests() {
  console.log("\n\x1b[1m── Social Accounts\x1b[0m")

  const list = await req("GET", "/api/v1/social/accounts")
  const isArray = Array.isArray(list.data as unknown)
  isArray && list.status === 200 ? ok("GET /social/accounts → 200 array") : fail("GET /social/accounts", `got ${list.status}: ${JSON.stringify(list.data)}`)
}

async function runPostsTests() {
  console.log("\n\x1b[1m── Posts\x1b[0m")

  const meRes = await req("GET", "/api/v1/auth/me")
  const userId = meRes.data.id as string | undefined
  if (!userId) {
    fail("Posts setup — could not get current user id")
    return
  }

  const stubAccountId = `facebook_test_stub_${Date.now()}`
  const client = newClient()
  let cleanupDone = false
  const createdIds: string[] = []

  const cleanup = async () => {
    if (cleanupDone) return
    cleanupDone = true
    for (const id of createdIds) {
      await req("DELETE", `/api/v1/posts/${id}`).catch(() => {})
    }
    try {
      await client.query("DELETE FROM social_accounts WHERE account_id = $1", [stubAccountId])
    } catch {}
    await client.end().catch(() => {})
  }

  try {
    await client.connect()
    await client.query(
      `INSERT INTO social_accounts
        (user_id, account_id, platform, username, display_name, followers_count, connection_status, access_token, connected_at, last_synced_at)
       VALUES ($1, $2, 'facebook', 'test_stub', 'Test Stub Page', 0, 'connected', 'stub_token', NOW(), NOW())`,
      [userId, stubAccountId]
    )
    ok("Inserted stub social_account for posts tests")
  } catch (e) {
    fail("Insert stub social_account", e instanceof Error ? e.message : String(e))
    await cleanup()
    return
  }

  try {
    const created = await req("POST", "/api/v1/posts", {
      content: "API test draft post " + Date.now(),
      accountIds: [stubAccountId],
      status: "draft",
    })
    created.status === 201 ? ok("POST /posts draft → 201") : fail("POST /posts draft", `got ${created.status}: ${JSON.stringify(created.data)}`)
    const postId = (created.data.post as Record<string, unknown>)?.id as string | undefined
    if (postId) createdIds.push(postId)

    if (!postId) {
      fail("POST /posts — no post.id in response")
    } else {
      const get = await req("GET", `/api/v1/posts/${postId}`)
      get.status === 200 ? ok("GET /posts/:id → 200") : fail("GET /posts/:id", `got ${get.status}: ${JSON.stringify(get.data)}`)

      const postRow = (get.data.post as Record<string, unknown>) ?? {}
      postRow.status === "draft" ? ok("GET /posts/:id status is draft") : fail("GET /posts/:id status", `got ${JSON.stringify(postRow.status)}`)
      Array.isArray(postRow.accountIds) ? ok("GET /posts/:id has accountIds array") : fail("GET /posts/:id accountIds", `got ${JSON.stringify(postRow.accountIds)}`)

      const patch = await req("PATCH", `/api/v1/posts/${postId}`, { content: "Updated content" })
      patch.status === 200 ? ok("PATCH /posts/:id → 200") : fail("PATCH /posts/:id", `got ${patch.status}: ${JSON.stringify(patch.data)}`)
      const patched = (patch.data.post as Record<string, unknown>) ?? {}
      patched.content === "Updated content" ? ok("PATCH /posts/:id content persisted") : fail("PATCH /posts/:id content", `got ${JSON.stringify(patched.content)}`)

      const del = await req("DELETE", `/api/v1/posts/${postId}`)
      del.status === 200 ? ok("DELETE /posts/:id → 200") : fail("DELETE /posts/:id", `got ${del.status}: ${JSON.stringify(del.data)}`)
      createdIds.splice(createdIds.indexOf(postId), 1)

      const gone = await req("GET", `/api/v1/posts/${postId}`)
      gone.status === 404 ? ok("GET /posts/:id after delete → 404") : fail("GET deleted post", `got ${gone.status}`)
    }

    const list = await req("GET", "/api/v1/posts?limit=10")
    list.status === 200 && Array.isArray(list.data.posts) ? ok("GET /posts list → 200 array") : fail("GET /posts list", `got ${list.status}: ${JSON.stringify(list.data)}`)

    const draftPost = await req("POST", "/api/v1/posts", {
      content: "Draft for listing " + Date.now(),
      accountIds: [stubAccountId],
      status: "draft",
    })
    const draftId = (draftPost.data.post as Record<string, unknown>)?.id as string | undefined
    if (draftId) createdIds.push(draftId)

    const scheduledAt = new Date(Date.now() + 86400000).toISOString()
    const scheduled = await req("POST", "/api/v1/posts", {
      content: "Scheduled post " + Date.now(),
      accountIds: [stubAccountId],
      scheduledAt,
    })
    scheduled.status === 201 ? ok("POST /posts scheduled → 201") : fail("POST /posts scheduled", `got ${scheduled.status}: ${JSON.stringify(scheduled.data)}`)
    const scheduledId = (scheduled.data.post as Record<string, unknown>)?.id as string | undefined
    if (scheduledId) createdIds.push(scheduledId)

    const scheduledRow = (scheduled.data.post as Record<string, unknown>) ?? {}
    scheduledRow.status === "scheduled" ? ok("POST /posts scheduled status is 'scheduled'") : fail("POST /posts scheduled status", `got ${JSON.stringify(scheduledRow.status)}`)
    scheduledRow.scheduledAt ? ok("POST /posts scheduled has scheduledAt") : fail("POST /posts scheduledAt missing", JSON.stringify(scheduledRow))

    if (scheduledId) {
      const getScheduled = await req("GET", `/api/v1/posts/${scheduledId}`)
      getScheduled.status === 200 ? ok("GET /posts/:id scheduled → 200") : fail("GET /posts/:id scheduled", `got ${getScheduled.status}`)
      const sRow = (getScheduled.data.post as Record<string, unknown>) ?? {}
      sRow.status === "scheduled" ? ok("GET /posts/:id scheduled status correct") : fail("GET /posts/:id scheduled status", `got ${JSON.stringify(sRow.status)}`)
    }

    const listAll = await req("GET", "/api/v1/posts?limit=50")
    if (listAll.status === 200 && Array.isArray(listAll.data.posts)) {
      const posts = listAll.data.posts as Record<string, unknown>[]
      const hasDraft = draftId ? posts.some((p) => p.id === draftId) : true
      const hasScheduled = scheduledId ? posts.some((p) => p.id === scheduledId) : true
      hasDraft ? ok("GET /posts list contains draft post") : fail("GET /posts list missing draft")
      hasScheduled ? ok("GET /posts list contains scheduled post") : fail("GET /posts list missing scheduled")
    } else {
      fail("GET /posts list", `got ${listAll.status}: ${JSON.stringify(listAll.data)}`)
    }

    const listScheduledOnly = await req("GET", "/api/v1/posts?status=scheduled&limit=50")
    if (listScheduledOnly.status === 200 && Array.isArray(listScheduledOnly.data.posts)) {
      const posts = listScheduledOnly.data.posts as Record<string, unknown>[]
      const allScheduled = posts.every((p) => p.status === "scheduled")
      allScheduled ? ok("GET /posts?status=scheduled returns only scheduled") : fail("GET /posts?status=scheduled has non-scheduled rows")
      scheduledId && posts.some((p) => p.id === scheduledId)
        ? ok("GET /posts?status=scheduled includes our scheduled post")
        : scheduledId ? fail("GET /posts?status=scheduled missing our post") : undefined
    } else {
      fail("GET /posts?status=scheduled", `got ${listScheduledOnly.status}`)
    }

    const listDraftOnly = await req("GET", "/api/v1/posts?status=draft&limit=50")
    if (listDraftOnly.status === 200 && Array.isArray(listDraftOnly.data.posts)) {
      const posts = listDraftOnly.data.posts as Record<string, unknown>[]
      const allDraft = posts.every((p) => p.status === "draft")
      allDraft ? ok("GET /posts?status=draft returns only drafts") : fail("GET /posts?status=draft has non-draft rows")
    } else {
      fail("GET /posts?status=draft", `got ${listDraftOnly.status}`)
    }

    const missingAccount = await req("POST", "/api/v1/posts", {
      content: "Should fail",
      accountIds: ["nonexistent_account_id"],
    })
    missingAccount.status === 404 ? ok("POST /posts unknown account → 404") : fail("POST /posts unknown account", `got ${missingAccount.status}`)

    const noContent = await req("POST", "/api/v1/posts", {
      content: "",
      accountIds: [stubAccountId],
    })
    noContent.status === 400 ? ok("POST /posts empty content → 400") : fail("POST /posts empty content", `got ${noContent.status}`)

    const noAccounts = await req("POST", "/api/v1/posts", {
      content: "Some content",
      accountIds: [],
    })
    noAccounts.status === 400 ? ok("POST /posts no accounts → 400") : fail("POST /posts no accounts", `got ${noAccounts.status}`)
  } finally {
    await cleanup()
    ok("Cleaned up stub social_account and test posts")
  }
}

async function runPlansTests() {
  console.log("\n\x1b[1m── Plans\x1b[0m")

  const res = await req("GET", "/api/v1/plans", undefined, false)
  if (res.status !== 200 || !Array.isArray(res.data as unknown)) {
    fail("GET /plans → 200 array", `got ${res.status}: ${JSON.stringify(res.data)}`)
    return
  }
  ok("GET /plans → 200 array")

  const plans = res.data as unknown as Array<{
    name: string
    price: number
    postLimit: number
    accountLimit: number
    features: string[]
  }>

  const free = plans.find((p) => p.name === "Free")
  const pro  = plans.find((p) => p.name === "Pro")
  const team = plans.find((p) => p.name === "Team")

  free ? ok("Free plan exists") : fail("Free plan missing")
  pro  ? ok("Pro plan exists")  : fail("Pro plan missing")
  team ? ok("Team plan exists") : fail("Team plan missing")

  if (pro) {
    pro.price === 5000          ? ok("Pro price is 5000")      : fail("Pro price",        `got ${pro.price}`)
    pro.accountLimit === 5      ? ok("Pro accountLimit is 5")  : fail("Pro accountLimit", `got ${pro.accountLimit}`)
    pro.postLimit === 50        ? ok("Pro postLimit is 50")    : fail("Pro postLimit",    `got ${pro.postLimit}`)
    Array.isArray(pro.features) ? ok("Pro has features array") : fail("Pro features not array")
  }

  if (team) {
    team.price === 15000         ? ok("Team price is 15000")     : fail("Team price",        `got ${team.price}`)
    team.accountLimit === 20     ? ok("Team accountLimit is 20") : fail("Team accountLimit", `got ${team.accountLimit}`)
    team.postLimit === 500       ? ok("Team postLimit is 500")   : fail("Team postLimit",    `got ${team.postLimit}`)
    Array.isArray(team.features) ? ok("Team has features array") : fail("Team features not array")
  }
}

async function runAnalyticsTests() {
  console.log("\n\x1b[1m── Analytics\x1b[0m")

  for (const range of ["7d", "30d", "90d"]) {
    const res = await req("GET", `/api/v1/analytics?range=${range}`)
    res.status === 200 && res.data.metrics ? ok(`GET /analytics?range=${range} → 200`) : fail(`GET /analytics?range=${range}`, `got ${res.status}: ${JSON.stringify(res.data)}`)
  }

  const filtered = await req("GET", "/api/v1/analytics?range=7d&platform=facebook")
  filtered.status === 200 ? ok("GET /analytics?platform=facebook → 200") : fail("GET /analytics platform filter", `got ${filtered.status}`)
}

async function runInboxTests() {
  console.log("\n\x1b[1m── Inbox\x1b[0m")

  const res = await req("GET", "/api/v1/inbox")
  res.status === 200 && Array.isArray(res.data.comments) && Array.isArray(res.data.messages)
    ? ok("GET /inbox → 200 with comments+messages arrays")
    : fail("GET /inbox", `got ${res.status}: ${JSON.stringify(res.data)}`)
}

async function runUnauthTests() {
  console.log("\n\x1b[1m── Auth protection\x1b[0m")
  const savedCookie = cookie
  cookie = ""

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

  cookie = savedCookie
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

  await dbStatus()
  await runAuthTests()
  await runAccountsTests()
  await runPostsTests()
  await runPlansTests()
  await runAnalyticsTests()
  await runInboxTests()
  await runUnauthTests()
  await runLogoutTest()

  console.log("")
  if (failed > 0) {
    console.log(`  Results: \x1b[32m${passed} passed\x1b[0m, \x1b[31m${failed} failed\x1b[0m`)
    process.exit(1)
  } else {
    console.log(`  Results: \x1b[32m${passed} passed\x1b[0m, 0 failed`)
  }
}

main().catch(err => {
  console.error("\x1b[31mFatal:\x1b[0m", err instanceof Error ? err.message : err)
  process.exit(1)
})
