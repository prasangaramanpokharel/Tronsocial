# Codebase Remediation Checklist

## Priority: CRITICAL (Do First)

### C1: Remove Console Logging
- [ ] `/components/social/InstagramComments.tsx` - Line 128: `console.error("Failed to like comment:", err)`
- [ ] `/components/social/InstagramComments.tsx` - Line 149: `console.error("Failed to hide comment:", err)`
- [ ] Review all `.error()` and `.log()` calls in `app/api/*`
- [ ] Review all `.error()` and `.log()` calls in `components/`
- [ ] Keep only in: scripts/, test files, debug pages under `/app/test/`
- **Estimated Time:** 30 minutes

### C2: Fix Type Casting with `any`
- [ ] `/app/api/v1/analytics/route.ts` line 359 - `(adapter as any).fetchPageInsights`
  ```typescript
  // Update ISocialPlatformAdapter to include optional fetchPageInsights
  interface ISocialPlatformAdapter {
    fetchPageInsights?(days: number): Promise<Analytics>
  }
  // Then: if ("fetchPageInsights" in adapter) { ... }
  ```
- [ ] `/app/api/v1/facebook/comments/hide/route.ts` line 32 - `(adapter as any).hideComment`
  ```typescript
  // Add to interface:
  hideComment?(commentId: string, hide: boolean): Promise<void>
  ```
- [ ] `/app/api/v1/facebook/comments/route.ts` lines 48-49 - `(c as any).isHidden`
  ```typescript
  // Ensure Comment type has isHidden property
  ```
- [ ] `/app/dashboard/inbox/post/[postId]/page.tsx` line 58 - `(c: any) =>`
  ```typescript
  // Use proper Comment type instead
  ```
- **Estimated Time:** 1.5 hours

### C3: Fix Migration File Names
- [ ] Rename `/db/migrations/add_page_metadata.ts` → `/db/migrations/addPageMetadata.ts`
- [ ] Rename `/db/migrations/add_post_insights_fields.ts` → `/db/migrations/addPostInsightsFields.ts`
- [ ] Rename `/db/migrations/add_views_to_post_stats.ts` → `/db/migrations/addViewsToPostStats.ts`
- [ ] Update any references in `db/migrate.ts` if needed
- **Estimated Time:** 15 minutes

---

## Priority: HIGH (Week 1-2)

### H1: Extract Duplicate authParams Logic
**Files affected:** 
- `services/api/adapters/facebookAdapter.ts` (lines 61-64)
- `services/api/adapters/instagramAdapter.ts` (lines 26-34)
- `services/api/adapters/tikTokAdapter.ts` (similar pattern)
- `services/api/adapters/youTubeAdapter.ts` (may also have)

**Action:**
```typescript
// Create lib/oauth/authParams.ts
export function buildAuthParams(
  accessToken: string,
  appSecret: string | undefined,
  extra = ""
): string {
  const proof = appSecret 
    ? generateAppSecretProof(accessToken, appSecret)
    : ""
  return `access_token=${accessToken}${proof ? `&appsecret_proof=${proof}` : ""}${extra}`
}

export function buildAuthParamsUrl(
  accessToken: string,
  appSecret: string | undefined,
  extra = ""
): string {
  return buildAuthParams(accessToken, appSecret, extra)
}
```

**Refactoring in adapters:**
```typescript
// OLD in FacebookAdapter
private get appSecretProof(): string {
  if (!this.appSecret) return ""
  return generateAppSecretProof(this.accessToken, this.appSecret)
}

private authParams(extra = ""): string {
  const proof = this.appSecret ? this.appSecretProof : ""
  return `access_token=${this.accessToken}${proof ? `&appsecret_proof=${proof}` : ""}${extra}`
}

// NEW in FacebookAdapter
private authParams(extra = ""): string {
  return buildAuthParams(this.accessToken, this.appSecret, extra)
}
```

- [ ] Create `lib/oauth/authParams.ts`
- [ ] Update FacebookAdapter.ts
- [ ] Update InstagramAdapter.ts
- [ ] Update TikTokAdapter.ts
- [ ] Update YouTubeAdapter.ts
- [ ] Test all adapters
- **Estimated Time:** 2 hours

### H2: Create Base Comment Component
**Files affected:**
- `components/social/FacebookComments.tsx` (532 lines)
- `components/social/InstagramComments.tsx` (419 lines)

**Action:**
```typescript
// Create components/social/BaseCommentComponent.tsx
interface BaseCommentProps<T extends Comment> {
  accountId: string
  postId?: string
  platform: "facebook" | "instagram"
  fetchEndpoint: (accountId: string, postId?: string) => string
  replyEndpoint: string
  hideEndpoint: string
  onFetchComments?: (comments: T[]) => void
}

export function BaseComments<T extends Comment>({
  accountId,
  postId,
  platform,
  fetchEndpoint,
  replyEndpoint,
  hideEndpoint,
  onFetchComments,
}: BaseCommentProps<T>) {
  // Shared logic here
}
```

Then refactor both:
```typescript
// FacebookComments.tsx
export function FacebookComments({ accountId, postId }: Props) {
  return (
    <BaseComments
      accountId={accountId}
      postId={postId}
      platform="facebook"
      fetchEndpoint={(aid, pid) => 
        pid 
          ? `/api/v1/posts/comments?postId=${pid}`
          : `/api/v1/inbox?platform=facebook&accountId=${aid}`
      }
      replyEndpoint="/api/v1/inbox/reply"
      hideEndpoint="/api/v1/facebook/comments/hide"
    />
  )
}
```

- [ ] Create `components/social/BaseCommentComponent.tsx`
- [ ] Extract common state management
- [ ] Extract common handlers (handleReply, handleHide)
- [ ] Update FacebookComments.tsx
- [ ] Update InstagramComments.tsx
- [ ] Test both components
- **Estimated Time:** 3-4 hours

### H3: Centralize Environment Configuration
**Files affected:** Multiple adapters and routes

**Action:**
```typescript
// Create lib/config.ts
export const config = {
  facebook: {
    appSecret: process.env.FACEBOOK_APP_SECRET || "",
    clientId: process.env.FACEBOOK_CLIENT_ID || "",
    clientSecret: process.env.FACEBOOK_CLIENT_SECRET || "",
  },
  instagram: {
    appSecret: process.env.FACEBOOK_APP_SECRET || "", // Same as Facebook
  },
  youtube: {
    clientId: process.env.YOUTUBE_CLIENT_ID || process.env.NEXT_PUBLIC_YOUTUBE_CLIENT_ID || "",
    clientSecret: process.env.YOUTUBE_CLIENT_SECRET || "",
  },
  tiktok: {
    clientId: process.env.NEXT_PUBLIC_TIKTOK_CLIENT_ID || "",
    clientSecret: process.env.TIKTOK_CLIENT_SECRET || "",
  },
  app: {
    url: process.env.NEXT_PUBLIC_APP_URL || "",
  },
} as const

export function ensureConfig() {
  if (!config.facebook.clientId) throw new Error("FACEBOOK_CLIENT_ID not set")
  if (!config.youtube.clientId) throw new Error("YOUTUBE_CLIENT_ID not set")
}
```

- [ ] Create `lib/config.ts`
- [ ] Update `services/api/adapters/facebookAdapter.ts`
- [ ] Update `services/api/adapters/instagramAdapter.ts`
- [ ] Update `services/api/adapters/tikTokAdapter.ts`
- [ ] Update `services/api/adapters/youTubeAdapter.ts`
- [ ] Update all OAuth routes
- **Estimated Time:** 1.5 hours

---

## Priority: MEDIUM (Week 2-3)

### M1: Move Inline Types to types/ Folder
**Files to create:**
- [ ] `types/analytics.ts` - Move analytics-related types
- [ ] `types/posts.ts` - Move post-related types
- [ ] `types/listening.ts` - Move listening-related types
- [ ] `types/webhooks.ts` - Move webhook types
- [ ] `types/payments.ts` - Move payment types

**From these routes:**
- `/app/api/v1/analytics/route.ts` - PostItem interface (line ~170)
- `/app/api/v1/cron/sync-stats/route.ts` - PublishedPost interface
- `/app/api/v1/listening/route.ts` - Keyword, Mention interfaces
- `/app/api/v1/posts/evergreen/route.ts` - EvergreenEntry interface
- `/app/api/v1/posts/recurring/route.ts` - RecurringPost interface
- `/app/api/v1/webhooks/tiktok/route.ts` - TikTokWebhookPayload interface

**Estimated Time:** 2 hours

### M2: Remove Duplicate Token Refresh Logic
**Location:** `/app/api/v1/analytics/route.ts` lines 9-25

**Action:**
```typescript
// OLD in analytics/route.ts
async function refreshYouTubeToken(refreshToken: string): Promise<string | null> {
  // ... implementation ...
}

// NEW - Use lib/oauth/refreshTokens.ts
import { refreshGoogleToken } from "@/lib/oauth/refreshTokens"

// Then in code:
const newToken = await refreshGoogleToken({
  refreshToken: account.refresh_token,
})
```

- [ ] Remove `refreshYouTubeToken` from analytics/route.ts
- [ ] Import from `lib/oauth/refreshTokens`
- [ ] Test YouTube account refresh
- **Estimated Time:** 45 minutes

### M3: Convert Promise .then() Chains to async/await
**Files affected:**
- [ ] `/app/dashboard/accounts/page.tsx`
- [ ] `/app/dashboard/settings/page.tsx` (multiple)
- [ ] `/app/dashboard/billing/page.tsx` (multiple)
- [ ] `/app/dashboard/checkout/[planId]/manual/page.tsx` (multiple)
- [ ] `/app/dashboard/checkout/[planId]/page.tsx` (multiple)
- [ ] `/app/dashboard/page.tsx`
- [ ] `/app/admin/(dashboard)/page.tsx`

**Pattern to replace:**
```typescript
// OLD
fetch(url).then(r => r.json()).then(data => setState(data))

// NEW
const r = await fetch(url)
const data = await r.json()
setState(data)
```

- [ ] Update all identified files
- [ ] Test each page still works
- **Estimated Time:** 2 hours

---

## Priority: LOW (Week 4+)

### L1: Split Large Adapter Classes
**FacebookAdapter.ts (1,062 lines) → Split into:**
- [ ] `FacebookProfileAdapter.ts` - Profile fetching
- [ ] `FacebookPostsAdapter.ts` - Post scheduling, media
- [ ] `FacebookAnalyticsAdapter.ts` - Analytics and insights
- **Estimated Time:** 4-5 hours

**InstagramAdapter.ts (749 lines) → Split into:**
- [ ] `InstagramProfileAdapter.ts`
- [ ] `InstagramPostsAdapter.ts`
- [ ] `InstagramAnalyticsAdapter.ts`
- **Estimated Time:** 3-4 hours

### L2: Split Large Page Components
**Analytics Page (908 lines) → Extract:**
- [ ] `MetricsCards.tsx` (120 lines) - Metric display cards
- [ ] `AnalyticsCharts.tsx` (150 lines) - Chart rendering
- [ ] `PostAnalyticsTable.tsx` (250 lines) - Post table
- [ ] `BestTimesChart.tsx` (80 lines)
- [ ] `ContentTypesChart.tsx` (80 lines)
- [ ] `analyticsExport.ts` (utility)

**Inbox DM Page (893 lines) → Extract:**
- [ ] Similar breakdown needed

**Schedule Page (767 lines) → Extract:**
- [ ] Similar breakdown needed

**Estimated Time (all 3):** 8-10 hours

### L3: Test Organization Restructuring
**Current:** `/testing/prasanga/` - All tests in one folder

**Target structure:**
```
testing/
  auth/
    auth.test.ts
  analytics/
    analytics.test.ts
  social/
    social.test.ts
```

- [ ] Create `testing/auth/`
- [ ] Create `testing/analytics/`
- [ ] Create `testing/social/`
- [ ] Move respective test files
- [ ] Update imports
- [ ] Verify all tests still pass
- **Estimated Time:** 1 hour

### L4: Audit Client Components for Server-Side Rendering
**Challenge:** 29 client components - audit which can be server-side

**Files to review:**
- `/app/dashboard/analytics/page.tsx` - Likely can be server-side
- `/app/dashboard/inbox/dm/page.tsx` - Likely can be server-side
- `/app/dashboard/schedule/page.tsx` - Likely can be server-side
- `/app/dashboard/billing/page.tsx` - Likely can be server-side
- Others...

**Estimated Time:** 4-6 hours (analysis + refactoring)

---

## Verification Checklist

Before committing changes:

### Code Quality
- [ ] Run `npm run lint` - No errors
- [ ] Run `npm run build` - Successful build
- [ ] Run `npm run test:api` - All tests pass
- [ ] Manual testing in dev environment

### Type Safety
- [ ] No `any` type remaining (except in test/debug code)
- [ ] TypeScript strict mode compliance
- [ ] All imports properly typed

### Console Hygiene
- [ ] `grep -r "console\." app/` returns only test/debug files
- [ ] No console.log/error in production components

### Naming Conventions
- [ ] No snake_case in source files
- [ ] All migrations use camelCase
- [ ] Components are PascalCase
- [ ] Functions/variables are camelCase

### Code Organization
- [ ] No inline types in routes (all in types/)
- [ ] No duplicate authParams logic
- [ ] No duplicate token refresh logic
- [ ] Test files organized by domain

### Documentation
- [ ] Update AGENTS.md if conventions changed
- [ ] Update README for any new config
- [ ] Add code comments for complex logic

---

## Effort Summary

| Phase | Tasks | Time | Priority |
|-------|-------|------|----------|
| **CRITICAL** | Console, any casts, migration names | 2 hours | Do first |
| **HIGH** | Duplicate patterns, base components, config | 7 hours | Week 1-2 |
| **MEDIUM** | Move types, token logic, .then chains | 4-5 hours | Week 2-3 |
| **LOW** | Split large files, reorganize tests, audit components | 18-20 hours | Week 4+ |
| **TOTAL** | All remediation | ~33 hours | 1-2 weeks |

---

## Success Criteria

After completing this checklist:

- ✅ No `any` types (except tests/debug)
- ✅ No console.log in production code
- ✅ All file names follow camelCase convention
- ✅ No duplicate authParams or token refresh logic
- ✅ All types in `types/` folder
- ✅ Tests organized by domain
- ✅ Large files split (all < 600 lines max)
- ✅ 100% tests passing
- ✅ `npm run build` succeeds
- ✅ `npm run lint` passes

**Final Code Quality Score Target:** 9.3-9.5/10
