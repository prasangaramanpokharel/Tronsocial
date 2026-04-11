---
name: post-scheduling-publishing
description: Implement post scheduling, queue management, and reliable delivery across multiple social platforms with retry logic and error handling
compatibility: opencode
metadata:
  audience: developers
  workflow: feature-development
---

# Post Scheduling & Publishing

Implement reliable post scheduling, queuing, and multi-platform publishing with proper error handling.

## Architecture Overview
- **Scheduling**: Vercel Cron Jobs (`app/api/cron/`) trigger scheduled posts
- **Queue Management**: Database-backed queue with status tracking
- **Publishing**: Multi-platform adapters handle actual publication
- **Error Handling**: Retry logic with exponential backoff

## Scheduling System Implementation

### 1. Database Schema
```typescript
// db/schema.ts
posts: {
  id: string;
  userId: string;
  content: string;
  platforms: string[]; // ['instagram', 'tiktok', 'facebook']
  scheduledFor: Date;
  status: 'draft' | 'scheduled' | 'published' | 'failed';
  publishedAt?: Date;
  failureReason?: string;
  retries: number;
  mediaUrls?: string[];
  createdAt: Date;
  updatedAt: Date;
}

publishingLogs: {
  id: string;
  postId: string;
  platform: string;
  status: 'pending' | 'success' | 'failed';
  response: object;
  error?: string;
  timestamp: Date;
}
```

### 2. Cron Job Setup
Create scheduling cron job:
```typescript
// app/api/cron/publish-scheduled-posts/route.ts
export async function POST(request: Request) {
  // Verify Vercel cron signature
  if (request.headers.get('x-vercel-cron-secret') !== process.env.CRON_SECRET) {
    return Response.json({ unauthorized: true }, { status: 401 });
  }

  try {
    // Fetch posts ready to publish
    const postsToPublish = await db.query(
      `SELECT * FROM posts 
       WHERE status = 'scheduled' 
       AND scheduledFor <= NOW()
       ORDER BY scheduledFor ASC
       LIMIT 100`
    );

    // Publish to each platform
    for (const post of postsToPublish) {
      await publishPost(post);
    }

    return Response.json({ success: true, published: postsToPublish.length });
  } catch (error) {
    console.error('Cron publish error:', error);
    return Response.json({ error: error.message }, { status: 500 });
  }
}
```

### 3. Publishing Logic
```typescript
async function publishPost(post: Post) {
  const results = [];
  
  for (const platform of post.platforms) {
    try {
      const adapter = getAdapter(platform);
      const result = await adapter.createPost({
        content: post.content,
        mediaUrls: post.mediaUrls,
      });

      // Log successful publish
      await logPublish(post.id, platform, 'success', result);
      results.push({ platform, status: 'success' });
    } catch (error) {
      // Handle retry logic
      await handlePublishError(post, platform, error);
      results.push({ platform, status: 'failed', error: error.message });
    }
  }

  // Update post status
  const allSucceeded = results.every(r => r.status === 'success');
  await updatePostStatus(post.id, allSucceeded ? 'published' : 'failed');
  
  return results;
}
```

### 4. Error Handling & Retries
```typescript
async function handlePublishError(
  post: Post,
  platform: string,
  error: Error
) {
  const maxRetries = 3;
  
  if (post.retries < maxRetries) {
    // Calculate exponential backoff: 5min, 15min, 1hour
    const delayMinutes = Math.pow(3, post.retries) * 5;
    const newScheduledTime = new Date(
      Date.now() + delayMinutes * 60000
    );

    await db.query(
      `UPDATE posts 
       SET scheduledFor = $1, retries = retries + 1
       WHERE id = $2`,
      [newScheduledTime, post.id]
    );
  } else {
    // Mark as failed after max retries
    await db.query(
      `UPDATE posts 
       SET status = 'failed', failureReason = $1
       WHERE id = $2`,
      [error.message, post.id]
    );
  }

  // Log failure
  await logPublish(post.id, platform, 'failed', { error: error.message });
}
```

### 5. API Endpoints

**POST /api/posts** - Create/schedule a post:
```typescript
{
  content: string;
  platforms: string[];
  scheduledFor: ISO8601;
  mediaUrls?: string[];
}
```

**GET /api/posts** - List scheduled posts:
```typescript
{
  status?: 'draft' | 'scheduled' | 'published' | 'failed';
  platform?: string;
  limit?: number;
  offset?: number;
}
```

**PATCH /api/posts/[id]** - Update scheduled post:
```typescript
// Can only update draft or failed posts
{
  content?: string;
  scheduledFor?: ISO8601;
  platforms?: string[];
}
```

**DELETE /api/posts/[id]** - Cancel scheduled post:
```typescript
// Only delete if not yet published
```

### 6. Queue Management UI
Features for post queue:
- View all scheduled posts
- Edit scheduled posts (before publish time)
- Cancel scheduled posts
- Retry failed posts
- Bulk publish/cancel operations
- Queue preview showing next 7 days

### 7. Media Handling
For posts with images/videos:
- Upload to Azure Blob Storage
- Generate platform-specific formats
- Handle platform size/duration limits
- Compress and optimize media

```typescript
async function prepareMedia(files: File[], platform: string) {
  const prepared = [];
  
  for (const file of files) {
    const url = await uploadToAzure(file);
    const optimized = await optimizeForPlatform(url, platform);
    prepared.push(optimized);
  }
  
  return prepared;
}
```

### 8. Monitoring & Logging
- Track publish success/failure rates
- Monitor cron job execution
- Alert on high failure rates
- Archive publishing logs for analytics

## Testing Strategies

**Unit Tests**:
- Test scheduling logic
- Test error handling and retries
- Test platform adapter calls

**Integration Tests**:
- Test full publish flow
- Test cron job execution
- Test database state updates

**E2E Tests**:
- Schedule posts via UI
- Verify posts publish at correct time
- Test retry mechanisms

## Common Issues & Solutions

### Posts Not Publishing
- Check cron job is configured in Vercel
- Verify adapter authentication tokens
- Check database for scheduled posts
- Review publishing logs

### Duplicate Posts
- Implement idempotency keys
- Use transaction-based publishing
- Check platform for duplicates before retry

### Token Expiration
- Refresh tokens before publishing
- Handle 401 errors gracefully
- Notify user of auth issues

## References
- `docs/cron/setup.md` - Cron job configuration
- `docs/implementation/` - Previous implementation work
- Vercel Cron Jobs documentation
