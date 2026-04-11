---
name: database-performance-optimization
description: Optimize PostgreSQL queries, implement database indexes, add caching layers, and improve API response times
compatibility: opencode
metadata:
  audience: developers
  workflow: maintenance
---

# Database & Performance Optimization

Optimize database queries, implement proper indexing, and add caching strategies for better performance.

## Project Database
- **System**: PostgreSQL (managed or self-hosted)
- **ORM**: Direct SQL queries with parameterized statements
- **Caching**: Response caching + component-level caching
- **Monitoring**: Query performance analysis

## Performance Optimization Steps

### 1. Identify Slow Queries
Enable query logging:
```sql
-- Set log_min_duration_statement to log slow queries (in ms)
ALTER SYSTEM SET log_min_duration_statement = 1000;
SELECT pg_reload_conf();
```

Tools for analysis:
- Use `EXPLAIN ANALYZE` to understand query plans
- Check slow query logs
- Monitor in production with database tools

### 2. Common Slow Query Patterns

**Full table scans**:
```sql
-- Bad: No index on userId
SELECT * FROM posts WHERE userId = $1;

-- Good: With index
CREATE INDEX idx_posts_userId ON posts(userId);
```

**N+1 queries**:
```typescript
// Bad: Fetches user for each post
const posts = await db.query('SELECT * FROM posts WHERE platform = $1');
for (const post of posts) {
  post.user = await db.query('SELECT * FROM users WHERE id = $1', [post.userId]);
}

// Good: Single JOIN query
const posts = await db.query(`
  SELECT p.*, u.name, u.email FROM posts p
  JOIN users u ON p.userId = u.id
  WHERE p.platform = $1
`);
```

**Missing indexes on WHERE/JOIN/ORDER BY**:
```sql
-- Create indexes for frequently filtered columns
CREATE INDEX idx_posts_platform_scheduledFor 
ON posts(platform, scheduledFor);

CREATE INDEX idx_accounts_userId_platform 
ON accounts(userId, platform);

CREATE INDEX idx_publishingLogs_postId 
ON publishingLogs(postId);
```

### 3. Essential Indexes

```sql
-- Users table
CREATE INDEX idx_users_email ON users(email);

-- Accounts table (OAuth storage)
CREATE INDEX idx_accounts_userId ON accounts(userId);
CREATE INDEX idx_accounts_userId_platform ON accounts(userId, platform);

-- Posts table
CREATE INDEX idx_posts_userId ON posts(userId);
CREATE INDEX idx_posts_platform ON posts(platform);
CREATE INDEX idx_posts_scheduledFor ON posts(scheduledFor);
CREATE INDEX idx_posts_status ON posts(status);
CREATE INDEX idx_posts_platform_scheduledFor 
ON posts(platform, scheduledFor) 
WHERE status = 'scheduled';

-- Analytics/Insights
CREATE INDEX idx_insights_postId ON insights(postId);
CREATE INDEX idx_insights_date ON insights(DATE(createdAt));
```

### 4. Query Optimization Techniques

**Use projection** (select only needed columns):
```sql
-- Bad: Selects all columns
SELECT * FROM posts WHERE userId = $1;

-- Good: Only needed columns
SELECT id, content, platform, scheduledFor, status 
FROM posts WHERE userId = $1;
```

**Add WHERE clause constraints**:
```sql
-- Bad: No time constraint
SELECT * FROM posts WHERE platform = $1;

-- Good: Limited time range
SELECT * FROM posts 
WHERE platform = $1 
AND createdAt > NOW() - INTERVAL '90 days'
LIMIT 100;
```

**Use LIMIT and OFFSET for pagination**:
```typescript
// Paginate results instead of fetching all
const limit = 20;
const offset = (page - 1) * limit;
const posts = await db.query(
  'SELECT * FROM posts WHERE userId = $1 ORDER BY createdAt DESC LIMIT $2 OFFSET $3',
  [userId, limit, offset]
);
```

**Aggregate at database level**:
```sql
-- Bad: Aggregate in application
const posts = await db.query('SELECT * FROM posts WHERE platform = $1');
const total = posts.length;

-- Good: Count at database
const { count } = await db.query(
  'SELECT COUNT(*) as count FROM posts WHERE platform = $1',
  [platform]
);
```

### 5. Caching Strategies

**Response Caching** (Next.js):
```typescript
// Cache analytics for 1 hour
export const revalidate = 3600;

export async function GET(request: Request) {
  const metrics = await getAnalytics();
  return Response.json(metrics);
}
```

**Component-level caching**:
```typescript
// Cache expensive computation
import { unstable_cache } from 'next/cache';

const getCachedAnalytics = unstable_cache(
  async (userId: string) => {
    return await calculateAnalytics(userId);
  },
  ['analytics'],
  { revalidate: 3600 } // 1 hour
);
```

**Manual cache invalidation**:
```typescript
// Invalidate cache when new post is published
import { revalidatePath } from 'next/cache';

export async function publishPost(post: Post) {
  const result = await publishToAllPlatforms(post);
  
  // Invalidate related caches
  revalidatePath('/dashboard');
  revalidatePath('/dashboard/analytics');
  
  return result;
}
```

**Redis for session/rate limiting** (optional):
```typescript
// Cache in Redis for frequently accessed data
import { redis } from '@/lib/redis';

export async function getUserMetrics(userId: string) {
  const cached = await redis.get(`metrics:${userId}`);
  if (cached) return JSON.parse(cached);

  const metrics = await calculateMetrics(userId);
  await redis.setex(`metrics:${userId}`, 3600, JSON.stringify(metrics));
  
  return metrics;
}
```

### 6. Connection Pooling
Configure database connection pooling:

```typescript
// lib/db.ts
import { Pool } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20, // Max connections
  min: 5,  // Min connections
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Reuse pool across requests
export const db = {
  query: (text: string, values?: any[]) => pool.query(text, values),
};
```

### 7. Monitoring & Alerts

**Query Performance Monitoring**:
```typescript
// Measure query execution time
export async function query(sql: string, values: any[]) {
  const start = Date.now();
  const result = await pool.query(sql, values);
  const duration = Date.now() - start;
  
  if (duration > 1000) {
    console.warn(`Slow query (${duration}ms): ${sql}`);
  }
  
  return result;
}
```

**Database size monitoring**:
```sql
-- Check database size
SELECT pg_size_pretty(pg_database_size('socialmedia_db'));

-- Check table sizes
SELECT schemaname, tablename, pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) 
FROM pg_tables 
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

### 8. Data Archival Strategy
Archive old data to reduce table sizes:

```sql
-- Archive posts older than 1 year
CREATE TABLE posts_archive AS 
SELECT * FROM posts 
WHERE createdAt < NOW() - INTERVAL '1 year';

-- Delete archived posts
DELETE FROM posts 
WHERE createdAt < NOW() - INTERVAL '1 year';

-- Create index on archived table
CREATE INDEX idx_posts_archive_userId ON posts_archive(userId);
```

### 9. Query Examples - Real Use Cases

**Fetch user's scheduled posts for next 7 days**:
```sql
SELECT id, content, platform, scheduledFor
FROM posts
WHERE userId = $1
  AND status = 'scheduled'
  AND scheduledFor BETWEEN NOW() AND NOW() + INTERVAL '7 days'
ORDER BY scheduledFor ASC;
```

**Get engagement metrics by platform**:
```sql
SELECT 
  platform,
  COUNT(*) as total_posts,
  AVG(likes) as avg_likes,
  AVG(comments) as avg_comments,
  AVG(shares) as avg_shares
FROM posts
WHERE userId = $1 AND createdAt > NOW() - INTERVAL '30 days'
GROUP BY platform
ORDER BY total_posts DESC;
```

**Find top performing content**:
```sql
SELECT 
  id, content, platform,
  (likes + comments * 2 + shares * 3) as engagement_score
FROM posts
WHERE userId = $1
ORDER BY engagement_score DESC
LIMIT 10;
```

### 10. Performance Benchmarks
Set targets for your application:
- Analytics load: < 500ms
- Post creation: < 1000ms
- Dashboard initial load: < 2s
- Search results: < 500ms

## Common Issues & Solutions

### Slow Analytics Dashboard
- Add indexes on date columns
- Implement materialized views for aggregations
- Cache computed metrics
- Paginate large result sets

### High Memory Usage
- Connection pooling prevents connection leaks
- Implement result streaming for large datasets
- Archive old data
- Clear unused caches

### Database Timeouts
- Optimize long-running queries
- Add query timeouts
- Implement circuit breakers for failed queries
- Check for table locks

## Testing Performance
```bash
# Load test with Apache Bench
ab -n 1000 -c 10 http://localhost:3000/api/analytics

# Monitor with local tools
npm run dev -- --debug
```

## References
- `docs/implementation/ANALYTICS_REFACTORING_REPORT.md` - Previous optimization work
- PostgreSQL documentation
- Next.js caching documentation
