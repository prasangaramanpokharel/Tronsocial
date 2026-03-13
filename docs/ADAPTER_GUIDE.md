# Adapter Pattern Implementation Guide

This document explains how the Adapter Pattern is implemented in Vibe Social and how to extend it.

## Overview

The Adapter Pattern provides a unified interface (`ISocialPlatformAdapter`) for interacting with different social media platforms (Facebook, Instagram, TikTok), allowing platform-specific implementation details to be hidden from the rest of the application.

## Core Interface

Located at: `services/api/adapters/ISocialPlatformAdapter.ts`

```typescript
export interface ISocialPlatformAdapter {
  fetchProfile(): Promise<Profile>
  schedulePost(post: PostData): Promise<PostResponse>
  getAnalytics(params: AnalyticsParams): Promise<AnalyticsData>
  fetchComments(postId?: string): Promise<Comment[]>
  fetchMessages(): Promise<Message[]>
  replyToComment(commentId: string, content: string): Promise<void>
  sendMessage(recipientId: string, content: string): Promise<void>
  disconnect(): Promise<void>
}
```

## Concrete Implementations

### 1. FacebookAdapter
Location: `services/api/adapters/FacebookAdapter.ts`

Implements Facebook Graph API integration:
- Profile fetching via `/me` endpoint
- Post publishing with `scheduled_publish_time`
- Facebook Insights for analytics
- Comments and messages management

### 2. InstagramAdapter
Location: `services/api/adapters/InstagramAdapter.ts`

Implements Instagram Graph API:
- Two-step media publishing process
- Instagram Insights
- Business account requirements
- Direct messaging integration

### 3. TikTokAdapter
Location: `services/api/adapters/TikTokAdapter.ts`

Implements TikTok API:
- Video upload endpoints
- Analytics data retrieval
- Comment management
- Platform-specific requirements

## Factory Pattern

The `AdapterFactory` manages adapter instances:

Location: `services/api/adapters/AdapterFactory.ts`

```typescript
// Get adapter instance
const adapter = AdapterFactory.getAdapter('facebook', accessToken)

// Use adapter
const profile = await adapter.fetchProfile()
const analytics = await adapter.getAnalytics(params)
```

### Features:
- **Caching**: Adapters are cached to avoid recreating instances
- **Key-based storage**: Uses platform + token hash as key
- **Factory method**: Creates appropriate adapter based on platform
- **Cleanup methods**: Clear cache when needed

## Adding a New Platform

To add support for a new platform (e.g., LinkedIn, Twitter):

### Step 1: Create Adapter Class

Create `services/api/adapters/LinkedInAdapter.ts`:

```typescript
import { ISocialPlatformAdapter } from "./ISocialPlatformAdapter"
import { Profile, PostData, PostResponse, AnalyticsParams, AnalyticsData, Comment, Message } from "@/types/social"

export class LinkedInAdapter implements ISocialPlatformAdapter {
  private accessToken: string

  constructor(accessToken: string) {
    this.accessToken = accessToken
  }

  async fetchProfile(): Promise<Profile> {
    // Implement LinkedIn API call
    const response = await fetch('https://api.linkedin.com/v2/me', {
      headers: {
        'Authorization': `Bearer ${this.accessToken}`
      }
    })
    const data = await response.json()
    
    return {
      id: data.id,
      platform: "linkedin",
      username: data.vanityName,
      displayName: `${data.firstName} ${data.lastName}`,
      followersCount: 0, // Fetch from connections API
      isConnected: true,
      accessToken: this.accessToken,
    }
  }

  async schedulePost(post: PostData): Promise<PostResponse> {
    // Implement LinkedIn share API
  }

  async getAnalytics(params: AnalyticsParams): Promise<AnalyticsData> {
    // Implement LinkedIn analytics
  }

  // ... implement other methods
}
```

### Step 2: Update Types

Add to `types/social.ts`:

```typescript
export type Platform = "facebook" | "instagram" | "tiktok" | "linkedin"
```

### Step 3: Update Factory

Modify `services/api/adapters/AdapterFactory.ts`:

```typescript
import { LinkedInAdapter } from "./LinkedInAdapter"

private static createAdapter(platform: Platform, accessToken: string): ISocialPlatformAdapter {
  switch (platform) {
    case "facebook":
      return new FacebookAdapter(accessToken)
    case "instagram":
      return new InstagramAdapter(accessToken)
    case "tiktok":
      return new TikTokAdapter(accessToken)
    case "linkedin":
      return new LinkedInAdapter(accessToken)
    default:
      throw new Error(`Unsupported platform: ${platform}`)
  }
}
```

### Step 4: Export Adapter

Update `services/api/adapters/index.ts`:

```typescript
export { LinkedInAdapter } from "./LinkedInAdapter"
```

### Step 5: Update UI

Add LinkedIn to platform lists in:
- `app/dashboard/accounts/page.tsx`
- `app/dashboard/composer/page.tsx`
- Platform colors and UI configurations

## Testing Adapters

### Unit Testing

```typescript
import { FacebookAdapter } from '@/services/api/adapters'

describe('FacebookAdapter', () => {
  it('should fetch profile', async () => {
    const adapter = new FacebookAdapter('test_token')
    const profile = await adapter.fetchProfile()
    
    expect(profile.platform).toBe('facebook')
    expect(profile.isConnected).toBe(true)
  })
})
```

### Mock Adapter for Testing

Create a mock adapter for UI testing:

```typescript
export class MockAdapter implements ISocialPlatformAdapter {
  async fetchProfile(): Promise<Profile> {
    return {
      id: 'mock_123',
      platform: 'facebook',
      username: 'test_user',
      displayName: 'Test User',
      followersCount: 1000,
      isConnected: true,
    }
  }
  
  // ... other mock implementations
}
```

Use in tests:

```typescript
// Replace real adapter with mock
AdapterFactory.clearAdapters()
const mockAdapter = new MockAdapter()
```

## Dependency Injection Example

```typescript
// In a React component
import { AdapterFactory } from '@/services/api/adapters'

function useAccountProfile(platform: Platform, token: string) {
  const [profile, setProfile] = useState<Profile | null>(null)
  
  useEffect(() => {
    const adapter = AdapterFactory.getAdapter(platform, token)
    adapter.fetchProfile().then(setProfile)
  }, [platform, token])
  
  return profile
}
```

## Best Practices

1. **Error Handling**: Always wrap API calls in try-catch blocks
2. **Type Safety**: Use TypeScript types consistently
3. **Token Management**: Never expose tokens in client-side code
4. **Rate Limiting**: Implement rate limiting for API calls
5. **Caching**: Use React Query for response caching
6. **Validation**: Validate data before sending to APIs

## Platform-Specific Considerations

### Facebook
- Requires Facebook App ID and App Secret
- Page access tokens for business pages
- Token expiration handling (60 days)

### Instagram
- Must be Instagram Business Account
- Requires Facebook app connection
- Media must be publicly accessible URLs

### TikTok
- Video-only platform (no image posts)
- Strict content guidelines
- Limited analytics access

## Environment Variables

```env
# .env.local
NEXT_PUBLIC_FACEBOOK_APP_ID=xxx
FACEBOOK_APP_SECRET=xxx
NEXT_PUBLIC_INSTAGRAM_APP_ID=xxx
INSTAGRAM_APP_SECRET=xxx
NEXT_PUBLIC_TIKTOK_CLIENT_KEY=xxx
TIKTOK_CLIENT_SECRET=xxx
```

## API Documentation References

- **Facebook Graph API**: https://developers.facebook.com/docs/graph-api
- **Instagram Graph API**: https://developers.facebook.com/docs/instagram-api
- **TikTok for Developers**: https://developers.tiktok.com/

## Summary

The Adapter Pattern in Vibe Social provides:
- ✅ Unified interface for all platforms
- ✅ Easy addition of new platforms
- ✅ Testable, modular code
- ✅ Clean separation of concerns
- ✅ Type-safe implementations
- ✅ Swappable mock implementations for testing
