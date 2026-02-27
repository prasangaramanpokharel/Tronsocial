# Vibe Social - Multi-Tenant Social Media Management Platform

A modern, production-ready social media management SaaS platform built with Next.js. Users connect their Facebook Pages, Instagram accounts, and TikTok profiles through **your platform's OAuth integration** to schedule, post, and analyze content.

## 🎯 Platform Architecture

**Multi-Tenant SaaS Model:**
- **YOU** (platform owner) create ONE Facebook App
- **ALL USERS** connect through your app via OAuth
- Users **do NOT** need their own API credentials
- Each user manages their own connected social accounts
- Similar to Buffer, Hootsuite, Later, etc.

📖 **[Read Full Architecture Documentation →](./ARCHITECTURE.md)**

## Features

### Core Functionality

- **Multi-Platform Support**: Manage Facebook, Instagram, and TikTok from one dashboard
- **Post Composer**: Create and schedule posts with media upload and multi-platform targeting
- **Content Scheduler**: Calendar and timeline views for managing scheduled content
- **Analytics Dashboard**: Track engagement, reach, and performance metrics across platforms
- **Engagement Inbox**: Unified inbox for comments and messages from all platforms
- **Account Management**: Connect and manage multiple social media accounts

### Technical Highlights

- **Adapter Pattern**: Clean abstraction layer for platform-specific API integrations
- **Dependency Injection**: Testable, modular architecture with swappable adapters
- **Type Safety**: Full TypeScript implementation
- **Modern UI**: shadcn/ui components with Tailwind CSS
- **Dark Mode**: Seamless theme switching
- **Responsive Design**: Mobile and desktop optimized

## Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **UI Components**: shadcn/ui
- **Data Fetching**: TanStack Query (React Query)
- **Charts**: Recharts
- **Date Handling**: date-fns
- **Theme**: next-themes

## Project Structure

```
/Users/redmen/Projects/vibeCoding/
├── app/                          # Next.js App Router
│   ├── dashboard/               # Dashboard pages
│   │   ├── accounts/           # Account management
│   │   ├── analytics/          # Analytics & reporting
│   │   ├── composer/           # Post composer
│   │   ├── inbox/              # Engagement inbox
│   │   ├── schedule/           # Content scheduler
│   │   └── settings/           # User settings
│   ├── globals.css             # Global styles
│   └── layout.tsx              # Root layout
├── components/                  # React components
│   ├── ui/                     # shadcn/ui components
│   ├── layout/                 # Layout components
│   ├── providers.tsx           # App providers
│   └── theme-provider.tsx      # Theme provider
├── services/                    # Business logic
│   └── api/
│       └── adapters/           # Platform adapters
│           ├── ISocialPlatformAdapter.ts
│           ├── FacebookAdapter.ts
│           ├── InstagramAdapter.ts
│           ├── TikTokAdapter.ts
│           └── AdapterFactory.ts
├── contexts/                    # React contexts
│   └── AuthContext.tsx         # Authentication context
├── hooks/                       # Custom hooks
├── types/                       # TypeScript types
│   ├── auth.ts                 # Auth types
│   └── social.ts               # Social media types
├── utils/                       # Utility functions
│   ├── formatting.ts           # Formatting utilities
│   └── scheduling.ts           # Scheduling utilities
└── lib/
    └── utils.ts                # Helper functions
```

## Quick Start

### 1. Installation

```bash
# Clone and install
git clone <repository-url>
cd vibeCoding
npm install
```

### 2. Configure Your Platform's Facebook App

**📖 [Follow Complete Setup Guide →](./FACEBOOK_OAUTH_SETUP.md)**

Quick version:
1. Create Facebook App at https://developers.facebook.com/apps
2. Add Facebook Login product
3. Configure OAuth redirect: `http://localhost:3000/api/auth/callback/facebook`
4. Copy your App ID and App Secret

### 3. Environment Setup

```bash
# Copy example environment file
cp .env.example .env.local

# Edit .env.local with your credentials:
# NEXT_PUBLIC_FACEBOOK_APP_ID=your_app_id_here
# FACEBOOK_APP_SECRET=your_app_secret_here
# NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 4. Start Development Server

```bash
npm run dev
# Open http://localhost:3000
```

### 5. Test OAuth Connection

1. Navigate to **Accounts** page
2. Click **"Connect Account"**
3. Click **"Connect with Facebook"**
4. Authorize your Facebook Pages
5. Pages appear automatically!

### Build for Production

```bash
npm run build
npm start
```

## Architecture

### Adapter Pattern

The application uses the Adapter Pattern to abstract platform-specific API integrations:

```typescript
interface ISocialPlatformAdapter {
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

Each platform (Facebook, Instagram, TikTok) implements this interface, allowing:
- Easy testing with mock adapters
- Clean separation of concerns
- Simple addition of new platforms

### Dependency Injection

The `AdapterFactory` manages adapter instances and provides dependency injection:

```typescript
const adapter = AdapterFactory.getAdapter(platform, accessToken)
const profile = await adapter.fetchProfile()
```

## Current Implementation Status

### Completed Features

- Project setup with Next.js, TypeScript, and Tailwind CSS
- shadcn/ui component library integration
- Full folder structure with features, services, adapters
- Platform adapter interface and implementations (Facebook, Instagram, TikTok)
- Authentication system with context and hooks
- Dashboard layout with navigation and theme toggle
- Social accounts connection and management UI
- Post composer with media upload and preview
- Scheduler with calendar and timeline views
- Engagement inbox for comments and messages
- Analytics pages with charts and metrics
- React Query setup for data fetching
- Utility functions for scheduling and formatting

### TODO: Real API Integration

Current adapters use mock data. To integrate with real APIs:

1. **Facebook Graph API**
   - Update `FacebookAdapter` in `services/api/adapters/FacebookAdapter.ts`
   - Add OAuth flow in account connection page
   - Reference: https://developers.facebook.com/docs/graph-api

2. **Instagram Graph API**
   - Update `InstagramAdapter` in `services/api/adapters/InstagramAdapter.ts`
   - Configure Instagram Business Account
   - Reference: https://developers.facebook.com/docs/instagram-api

3. **TikTok API**
   - Update `TikTokAdapter` in `services/api/adapters/TikTokAdapter.ts`
   - Register for TikTok for Developers
   - Reference: https://developers.tiktok.com/

4. **Environment Variables**
   - Create `.env.local`:
   ```
   NEXT_PUBLIC_FACEBOOK_APP_ID=your_app_id
   NEXT_PUBLIC_INSTAGRAM_APP_ID=your_app_id
   NEXT_PUBLIC_TIKTOK_CLIENT_KEY=your_client_key
   ```

### Team Collaboration (Future)

To implement team features:
- Add role-based access control (RBAC)
- Implement approval workflows
- Add team member management UI
- Create permission system in `types/auth.ts`

## Key Files Reference

- **Adapters**: `services/api/adapters/*.ts`
- **Types**: `types/social.ts`, `types/auth.ts`
- **Utils**: `utils/formatting.ts`, `utils/scheduling.ts`
- **Dashboard**: `app/dashboard/**/page.tsx`
- **Components**: `components/ui/*.tsx`

## Development Tips

1. **Adding a New Platform**:
   - Create adapter implementing `ISocialPlatformAdapter`
   - Add to `AdapterFactory`
   - Update platform types in `types/social.ts`

2. **Customizing UI**:
   - All UI components in `components/ui/` are customizable
   - Modify theme in `app/globals.css`
   - Adjust Tailwind config in `tailwind.config.js`

3. **Testing Adapters**:
   ```typescript
   import { FacebookAdapter } from '@/services/api/adapters'
   const adapter = new FacebookAdapter('test_token')
   const profile = await adapter.fetchProfile()
   ```

## Contributing

This is a scaffold/starter project. To extend:

1. Replace mock data with real API calls
2. Implement OAuth flows for each platform
3. Add comprehensive error handling
4. Implement data persistence layer
5. Add unit and integration tests

## License

MIT
