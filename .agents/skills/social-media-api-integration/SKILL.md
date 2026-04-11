---
name: social-media-api-integration
description: Integrate new social media platforms (Instagram, TikTok, YouTube, Facebook) following existing adapter patterns and API authentication flows
compatibility: opencode
metadata:
  audience: developers
  workflow: feature-development
---

# Social Media API Integration

Add support for new social media platforms or extend existing platform functionality.

## Prerequisites
- Understand existing adapter pattern in `lib/adapters/`
- Review current implementations: Instagram, TikTok, YouTube, Facebook
- Familiarity with Next.js API routes and PostgreSQL

## API Integration Steps

### 1. Analyze Existing Adapters
Review the adapter pattern in the project:
- `lib/adapters/instagram.ts` - Instagram Business API
- `lib/adapters/tiktok.ts` - TikTok API
- `lib/adapters/youtube.ts` - YouTube API
- `lib/adapters/facebook.ts` - Facebook Graph API

Each adapter implements:
- Authentication/token management
- Post creation/scheduling
- Analytics/insights retrieval
- Error handling with specific API error codes

### 2. Create New Adapter
Create a new adapter file following the pattern:
```typescript
// lib/adapters/[platform].ts

interface PlatformConfig {
  apiKey: string;
  apiSecret?: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: Date;
}

export class [Platform]Adapter {
  constructor(config: PlatformConfig) { }
  
  async authenticate(): Promise<boolean> { }
  async createPost(content: PostContent): Promise<PostResult> { }
  async schedulePost(content: PostContent, scheduledFor: Date): Promise<PostResult> { }
  async getAnalytics(postId: string): Promise<Analytics> { }
  async refreshToken(): Promise<boolean> { }
}
```

### 3. Handle OAuth Flow
- Add OAuth routes in `app/api/auth/[platform]/`
- Store tokens in PostgreSQL with encryption
- Implement token refresh logic before expiration
- Handle scope requirements and permission errors

### 4. Database Schema
Update `db/schema.ts` to support new platform:
```typescript
accounts: {
  id, userId, platform, accessToken, refreshToken, expiresAt, ...
}
```

### 5. API Endpoint Integration
Create platform-specific endpoints:
- `POST /api/posts` - Create/schedule posts
- `GET /api/analytics/[platform]` - Fetch analytics
- `POST /api/webhooks/[platform]` - Handle platform webhooks

### 6. Error Handling
Implement platform-specific error codes:
- Authentication errors (invalid token, expired)
- Rate limiting (respect platform rate limits)
- Validation errors (content too long, invalid format)
- Authorization errors (missing permissions)

### 7. Testing
- Create adapter tests in `__tests__/adapters/`
- Test token refresh flows
- Test error scenarios and edge cases
- Mock API responses

## Common Issues & Solutions

### Token Expiration
- Store `expiresAt` timestamp in database
- Refresh token before making API calls
- Implement exponential backoff for refresh failures

### Rate Limiting
- Implement request queuing for high-volume posts
- Check platform rate limit headers
- Add configurable throttling

### Permission Errors
- Request required scopes during OAuth
- Document minimum required permissions
- Handle graceful degradation when permissions missing

## References
- `docs/api-guides/` - API audit reports for each platform
- `docs/app-review/` - Facebook App Review requirements
- Platform documentation links in adapter files
