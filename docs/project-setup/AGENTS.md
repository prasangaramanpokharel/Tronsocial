---
name: Social Media Manager Agent Rules
description: Comprehensive coding standards and architectural guidelines for Social Media Manager development
version: 2.0
lastUpdated: 2026-04-11
---

# Social Media Manager — Agent Rules

Next.js 15 App Router · TypeScript · PostgreSQL · Tailwind CSS · shadcn/ui

## 🎯 Core Development Principles

- **Think First**: Plan the approach, identify the right file, then implement
- **Minimal Code**: No over-engineering. No speculative abstractions
- **No Redundancy**: Before creating anything, search for an existing implementation
- **Clean Code**: No `console.log`, debug statements, or commented code in commits
- **No Magic**: No hardcoded values. Use constants or environment variables
- **Error Handling**: Handle errors explicitly with typed results. No silent failures
- **Learn Before Build**: Always read official docs before implementing integrations
- **Test First**: Write tests before implementation. All tests must pass before committing
- **Read Agent Skills First**: Always read `.agents/skills/` before writing code
- **Docs in docs/ Only**: NEVER create .md files in root. Always use `docs/` directory

---

## ✅ Important: Read Agent Skills Before Coding

**These 5 project skills contain essential patterns and best practices:**

1. **`.agents/skills/social-media-api-integration/SKILL.md`**
   - Adapter pattern for platform integrations
   - OAuth implementation guidelines
   - Error handling for API calls

2. **`.agents/skills/analytics-dashboard-development/SKILL.md`**
   - React Server Component patterns
   - Response caching strategies
   - Metrics computation and display

3. **`.agents/skills/post-scheduling-publishing/SKILL.md`**
   - Database-backed queue management
   - Cron job setup and execution
   - Retry logic with exponential backoff

4. **`.agents/skills/oauth-authentication-setup/SKILL.md`**
   - OAuth 2.0 flow implementation
   - Secure token storage and encryption
   - Token refresh mechanisms

5. **`.agents/skills/database-performance-optimization/SKILL.md`**
   - Query optimization techniques
   - Index strategies for common queries
   - Caching layer implementation

**Before implementing any feature, load the relevant skill and follow its patterns.**

---

## 🔤 Naming Conventions

### ⚠️ CRITICAL: ONLY camelCase & PascalCase — NEVER snake_case

```typescript
// ✅ ALWAYS use camelCase for variables and functions
const getUserAnalytics = async (userId: string) => {};
const userEngagementMetrics = await fetchMetrics(userId);
const isPostScheduled = post.status === 'scheduled';
const platformAuthTokens = new Map<string, string>();

// ✅ ALWAYS use PascalCase for classes and components
class InstagramAdapter {}
class TokenManager {}
export const AnalyticsDashboard = () => {};
export const MetricCard = () => {};
interface PostContent {}
interface AnalyticsMetrics {}

// ❌ NEVER use snake_case anywhere
const get_user_analytics = () => {};              // WRONG
const user_data = {};                             // WRONG
const platform_tokens = new Map();                // WRONG
class instagram_adapter {}                        // WRONG
export const analytics_dashboard = () => {};      // WRONG
interface post_content {}                         // WRONG
```

### File Names
```typescript
// ✅ CORRECT - Use camelCase for files
lib/adapters/instagramAdapter.ts
lib/services/postSchedulingService.ts
lib/auth/tokenManager.ts
app/api/auth/callbackHandler.ts
components/analytics/MetricCard.tsx
hooks/useUserMetrics.ts
types/adapters.ts
contexts/authContext.tsx

// ❌ WRONG - Never use kebab-case or snake_case
lib/adapters/instagram-adapter.ts
lib/adapters/instagram_adapter.ts
lib/services/post-scheduling-service.ts
lib/services/post_scheduling_service.ts
hooks/use-user-metrics.ts
hooks/use_user_metrics.ts
```

### Database Columns
Database schema MUST use camelCase (not PostgreSQL snake_case convention):

```typescript
// ✅ CORRECT - All columns in camelCase
interface UsersTable {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

interface AccountsTable {
  id: string;
  userId: string;              // camelCase
  platformName: string;        // camelCase
  accessToken: string;         // camelCase
  refreshToken: string;        // camelCase
  tokenExpiresAt: Date;        // camelCase
  createdAt: Date;
}

interface PostsTable {
  id: string;
  userId: string;
  content: string;
  platforms: string[];
  scheduledFor: Date;
  publishedAt?: Date;
  createdAt: Date;
}

// ❌ WRONG - Never use snake_case in schema
interface UsersTable {
  user_id: string;             // WRONG
  password_hash: string;       // WRONG
  created_at: Date;            // WRONG
}
```

### Route Handlers
```typescript
// ✅ CORRECT
app/api/auth/[platform]/route.ts
app/api/posts/route.ts
app/api/analytics/route.ts
app/api/cron/publishScheduledPosts/route.ts
app/dashboard/layout.tsx

// ❌ WRONG
app/api/auth/[platform]/route.ts       // This is correct ✅
app/api/publish-posts/route.ts         // Use publishPosts instead
app/api/get_analytics/route.ts         // Never snake_case
```

### Environment Variables
Environment variable keys use UPPER_SNAKE_CASE (this is the exception):

```bash
# ✅ CORRECT - ENV vars use UPPER_SNAKE_CASE
FACEBOOK_APP_ID=...
FACEBOOK_APP_SECRET=...
DATABASE_URL=...
JWT_SECRET=...
ENCRYPTION_KEY=...

# Access in code with camelCase:
const facebookAppId = process.env.FACEBOOK_APP_ID;
const facebookAppSecret = process.env.FACEBOOK_APP_SECRET;
const databaseUrl = process.env.DATABASE_URL;
const jwtSecret = process.env.JWT_SECRET;
```

---

## 📁 Project Structure

```
socialmedia-manager/
├── app/                          # Next.js 15 App Router (NO business logic here)
│   ├── (auth)/                   # Auth routes group
│   │   ├── login/page.tsx
│   │   └── callback/page.tsx
│   ├── dashboard/                # Main dashboard (protected)
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   └── analytics/page.tsx
│   ├── api/                      # API routes (thin - logic in services)
│   │   ├── auth/[platform]/route.ts
│   │   ├── posts/route.ts
│   │   ├── analytics/route.ts
│   │   ├── cron/publishScheduledPosts/route.ts
│   │   └── webhooks/[platform]/route.ts
│   └── layout.tsx                # Root layout
│
├── components/                   # React components (UI only - NO data fetching)
│   ├── ui/                       # shadcn/ui components (auto-generated)
│   ├── analytics/                # Analytics components
│   │   ├── MetricCard.tsx
│   │   └── AnalyticsChart.tsx
│   ├── posts/                    # Post components
│   │   ├── PostComposer.tsx
│   │   └── PostScheduler.tsx
│   └── layout/                   # Layout components
│       ├── Sidebar.tsx
│       └── NavBar.tsx
│
├── lib/                          # Utilities and services
│   ├── adapters/                 # Platform adapters (camelCase)
│   │   ├── instagramAdapter.ts   # NOT instagram_adapter.ts
│   │   ├── tiktokAdapter.ts
│   │   ├── youtubeAdapter.ts
│   │   └── facebookAdapter.ts
│   ├── services/                 # Business logic
│   │   ├── postSchedulingService.ts
│   │   ├── analyticsService.ts
│   │   └── authService.ts
│   ├── auth/                     # Auth utilities
│   │   ├── tokenManager.ts       # NOT token_manager.ts
│   │   └── jwtHandler.ts         # NOT jwt_handler.ts
│   ├── utils/                    # Helper functions
│   │   ├── formatters.ts
│   │   └── validators.ts
│   └── db.ts                     # Database connection singleton
│
├── db/                           # Database
│   └── schema.ts                 # Database schema with camelCase columns
│
├── hooks/                        # React hooks (camelCase)
│   ├── useUserMetrics.ts         # NOT use_user_metrics.ts
│   ├── usePostScheduling.ts
│   └── usePlatformAuth.ts
│
├── types/                        # TypeScript interfaces and types (camelCase)
│   ├── index.ts
│   ├── adapters.ts
│   └── api.ts
│
├── contexts/                     # React contexts (camelCase)
│   └── authContext.tsx           # NOT auth_context.tsx
│
├── .agents/                      # OpenCode agent skills
│   └── skills/
│       ├── social-media-api-integration/
│       ├── analytics-dashboard-development/
│       ├── post-scheduling-publishing/
│       ├── oauth-authentication-setup/
│       └── database-performance-optimization/
│
├── docs/                         # Documentation (EVERYTHING here, NEVER in root)
│   ├── README.md
│   ├── INDEX.md
│   ├── AGENTS.md                 # This file
│   ├── project-setup/
│   ├── api-guides/
│   ├── implementation/
│   ├── audits/
│   └── troubleshooting/
│
└── .env.example                  # Example environment variables
```

---

## 🔧 Code Examples

### TypeScript Variables (camelCase)
```typescript
// ✅ CORRECT
const userEngagementMetrics = await fetchMetrics(userId);
const isPostScheduled = post.status === 'scheduled';
const scheduledPostsForToday = posts.filter(p => isToday(p.scheduledFor));
const platformAuthTokens = new Map<string, string>();
const instagramAccessToken = await getToken('instagram');

// ❌ WRONG
const user_engagement_metrics = await fetchMetrics(userId);
const is_post_scheduled = post.status === 'scheduled';
const scheduled_posts_for_today = posts.filter(...);
const platform_auth_tokens = new Map();
```

### React Components (PascalCase)
```typescript
// ✅ CORRECT
export const AnalyticsDashboard = ({ userId }: Props) => {
  return <div>Content</div>;
};

export const MetricCard = ({ label, value }: MetricCardProps) => {
  return <div>{label}: {value}</div>;
};

class InstagramAdapter {
  async createPost(content: PostContent) {}
}

// ❌ WRONG
export const analyticsDashboard = () => {};
export const metricCard = () => {};
class instagram_adapter {}
```

### Async/Await (camelCase)
```typescript
// ✅ CORRECT
async function getAnalytics(userId: string): Promise<AnalyticsMetrics> {
  const userData = await fetchUserData(userId);
  const platformData = await fetchPlatformMetrics(userId);
  return processMetrics(userData, platformData);
}

// ✅ CORRECT - Parallel execution
const [instagramData, tiktokData] = await Promise.all([
  fetchInstagramAnalytics(userId),
  fetchTikTokAnalytics(userId),
]);

// ❌ WRONG
async function get_analytics(user_id) {
  const user_data = await fetch_user_data(user_id);
}
```

### Database Queries (camelCase columns)
```typescript
// ✅ CORRECT - camelCase columns
const user = await db.query(
  'SELECT id, email, createdAt FROM users WHERE userId = $1',
  [userId]
);

const posts = await db.query(
  'SELECT id, content, scheduledFor FROM posts WHERE userId = $1 ORDER BY createdAt DESC',
  [userId]
);

// ❌ WRONG - snake_case columns
const user = await db.query(
  'SELECT id, email, created_at FROM users WHERE user_id = $1',
  [userId]
);
```

### Error Handling (camelCase)
```typescript
// ✅ CORRECT
try {
  const result = await publishToInstagram(post);
} catch (error) {
  if (error instanceof AuthenticationError) {
    handleAuthError(error);
  } else if (error instanceof RateLimitError) {
    handleRateLimitError(error);
  }
}

// ❌ WRONG - snake_case
try {
  const result = await publish_to_instagram(post);
} catch (error) {
  handle_auth_error(error);
}
```

---

## 📚 Agent Skills Reference

Before implementing, load the relevant skill:

### When Adding a New Platform
Load: `.agents/skills/social-media-api-integration/SKILL.md`
- Review existing adapter patterns
- Follow PlatformAdapter interface
- Implement OAuth flow
- Handle errors

### When Building Dashboards
Load: `.agents/skills/analytics-dashboard-development/SKILL.md`
- Use React Server Components
- Implement response caching
- Display metrics with charts
- Optimize queries

### When Scheduling Posts
Load: `.agents/skills/post-scheduling-publishing/SKILL.md`
- Database-backed queue
- Cron job setup
- Retry mechanisms
- Error tracking

### When Handling Authentication
Load: `.agents/skills/oauth-authentication-setup/SKILL.md`
- OAuth 2.0 flows
- Token encryption
- Token refresh logic
- Session management

### When Optimizing Performance
Load: `.agents/skills/database-performance-optimization/SKILL.md`
- Index creation
- Query optimization
- Caching strategies
- Monitoring

---

## 📖 Documentation Standards

### CRITICAL: Never Create .md Files in Root

All documentation must be in `docs/` directory:

```
✅ CORRECT
docs/README.md
docs/AGENTS.md
docs/INDEX.md
docs/project-setup/SETUP_GUIDE.md
docs/api-guides/INSTAGRAM_API.md
docs/implementation/CACHING.md
docs/troubleshooting/AUTH_ISSUES.md

❌ WRONG - Never in root
README.md (should be docs/README.md)
AGENTS.md (should be docs/AGENTS.md)
SETUP_GUIDE.md (should be docs/project-setup/SETUP_GUIDE.md)
API_GUIDE.md (should be docs/api-guides/...)
```

### Documentation Directory Structure
```
docs/
├── INDEX.md                      # Navigation and file organization
├── README.md                     # Project overview
├── AGENTS.md                     # Coding standards (this file)
├── project-setup/                # Getting started guides
├── api-guides/                   # Platform API documentation
├── implementation/               # Implementation guides
├── troubleshooting/              # Known issues and solutions
└── audits/                       # Code reviews and analysis
```

### When to Create Documentation
Document:
- Complex architectural decisions
- New features or significant changes
- Known issues and workarounds
- Setup and configuration steps
- API integration guides

But ALWAYS place in `docs/` subdirectory with camelCase filenames.

---

## 🧪 Testing Standards

### Test File Names (camelCase)
```typescript
// ✅ CORRECT
__tests__/adapters/instagramAdapter.test.ts
__tests__/services/postSchedulingService.test.ts
__tests__/hooks/useUserMetrics.test.ts
__tests__/auth/tokenManager.test.ts

// ❌ WRONG
__tests__/adapters/instagram_adapter.test.ts
__tests__/services/post-scheduling-service.test.ts
__tests__/hooks/use_user_metrics.test.ts
```

### Test Structure
```typescript
// ✅ CORRECT
describe('InstagramAdapter', () => {
  describe('createPost', () => {
    it('should publish post successfully', async () => {
      // Arrange
      const adapter = new InstagramAdapter(mockConfig);
      const postContent: PostContent = { /* ... */ };
      
      // Act
      const result = await adapter.createPost(postContent);
      
      // Assert
      expect(result.success).toBe(true);
    });
  });
});
```

---

## ✨ Code Review Checklist

Before committing, verify:

- [ ] All variables use **camelCase** (NO snake_case)
- [ ] All classes/components use **PascalCase**
- [ ] All files use **camelCase** (NO kebab-case or snake_case)
- [ ] Database columns are **camelCase**
- [ ] TypeScript types properly defined (no `any`)
- [ ] No hardcoded secrets
- [ ] Error handling implemented
- [ ] Async/await used (not promises)
- [ ] Parameterized SQL queries
- [ ] React best practices followed
- [ ] **All .md docs in `docs/` directory**
- [ ] **Agent skills read before implementation**
- [ ] Tests pass before commit

---

## 🔗 Quick Links

- **Agent Skills**: `.agents/skills/` directory
- **Documentation Index**: `docs/INDEX.md`
- **Project Setup**: `docs/project-setup/`
- **API Guides**: `docs/api-guides/`
- **Database Schema**: `db/schema.ts`
- **Type Definitions**: `types/index.ts`

---

**Last Updated**: April 11, 2026  
**Project**: Social Media Manager (Tronsocial)  
**Status**: ✅ Production Ready

**Remember**: Always read agent skills and follow naming conventions (camelCase/PascalCase only).
