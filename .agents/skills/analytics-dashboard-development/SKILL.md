---
name: analytics-dashboard-development
description: Develop and optimize analytics dashboards, implement caching strategies, and add metrics visualization across social platforms
compatibility: opencode
metadata:
  audience: developers
  workflow: feature-development
---

# Analytics Dashboard Development

Build and enhance analytics dashboards with proper data fetching, caching, and visualization.

## Project Context
- Framework: Next.js 15 (App Router) with React Server Components
- Dashboards: `app/dashboard/` for main dashboard, platform-specific analytics
- Caching: Response caching and component-level optimization
- Database: PostgreSQL with optimized queries

## Dashboard Implementation Steps

### 1. Data Fetching Patterns
Use React Server Components for analytics data:

```typescript
// app/dashboard/analytics/page.tsx
async function AnalyticsDashboard() {
  // Fetch analytics with caching
  const metrics = await getAnalytics({
    period: '30d',
    cache: true,  // Enable response caching
  });
  
  return <AnalyticsView metrics={metrics} />;
}
```

### 2. Caching Strategy
Implement multi-level caching:

**Response Caching** (Next.js Response):
```typescript
export const revalidate = 3600; // 1 hour
```

**Component-level Caching**:
- Use `unstable_cache()` for expensive queries
- Cache analytics computations
- Implement invalidation on new posts

### 3. Metrics to Display
Standard analytics for all platforms:
- **Engagement**: Likes, comments, shares
- **Reach**: Impressions, clicks, saves
- **Audience**: Followers/subscribers growth
- **Content**: Top-performing posts, posting times
- **Trends**: Week-over-week, month-over-month growth

### 4. Building Analytics Components

**Metrics Cards**:
```typescript
<MetricCard
  label="Total Engagement"
  value={12504}
  change={+12.5}
  trend="up"
/>
```

**Charts**:
- Line charts for trend over time
- Bar charts for platform comparison
- Pie charts for engagement breakdown
- Use `recharts` or `chart.js` for visualization

### 5. Platform-Specific Analytics
Each platform has unique metrics:

**Instagram**:
- Reach, impressions, engagement rate
- Saves, shares, profile visits
- Audience demographics and insights

**TikTok**:
- Video play count, average watch time
- Traffic source analysis
- Engagement rate

**YouTube**:
- Views, watch time, subscribers
- Average view duration
- Traffic sources

**Facebook**:
- Post reach, engagement, clicks
- Video 3-second views
- Link clicks, comments

### 6. Real-time Updates
Implement real-time analytics refresh:
```typescript
// Auto-refresh analytics every 5 minutes
const { data, mutate } = useSWR('/api/analytics', fetcher, {
  revalidateInterval: 300000,
});
```

### 7. Performance Optimization
- Use `<Suspense>` for progressive loading
- Implement skeleton loaders
- Lazy load charts below the fold
- Optimize database queries with indexes
- Cache expensive aggregations

### 8. Data Export Features
- Export as CSV/PDF
- Email scheduled reports
- API endpoint for data access
- Historical data archival

## Database Queries
Optimize analytics queries:
```sql
-- Fetch aggregated metrics with caching
SELECT 
  platform,
  DATE(created_at) as date,
  COUNT(*) as post_count,
  SUM(engagement) as total_engagement
FROM posts
GROUP BY platform, DATE(created_at)
ORDER BY date DESC;
```

## Testing Analytics
- Mock API responses for different scenarios
- Test cache invalidation
- Verify metric calculations
- Performance test with large datasets

## Common Issues & Solutions

### Stale Data
- Implement proper cache revalidation
- Use manual mutation triggers
- Set appropriate revalidate times

### Performance Bottlenecks
- Index frequently queried columns
- Paginate large result sets
- Use materialized views for aggregations

### Missing Metrics
- Check platform-specific API availability
- Handle missing data gracefully
- Show data unavailable message

## References
- `docs/implementation/ANALYTICS_REFACTORING_REPORT.md` - Previous refactoring work
- `docs/api-guides/` - Platform-specific API capabilities
- Next.js caching docs
