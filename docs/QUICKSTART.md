# Vibe Social - Quick Start Guide

## Installation & Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Development Server
```bash
npm run dev
```

The application will be available at: http://localhost:3000

### 3. Build for Production
```bash
npm run build
npm start
```

## Project Navigation

Once the development server is running, you can access:

- **Dashboard**: `/dashboard` - Overview of all metrics and accounts
- **Composer**: `/dashboard/composer` - Create and schedule posts
- **Schedule**: `/dashboard/schedule` - Calendar view of scheduled posts
- **Analytics**: `/dashboard/analytics` - Performance metrics and charts
- **Inbox**: `/dashboard/inbox` - Unified comments and messages
- **Accounts**: `/dashboard/accounts` - Manage connected social accounts
- **Settings**: `/dashboard/settings` - User preferences

## Features Demo

The application currently uses **mock data** to demonstrate all features:

1. **Dashboard** - Shows sample metrics for 3 connected platforms
2. **Post Composer** - Fully functional UI with media upload preview
3. **Scheduler** - Interactive calendar with sample scheduled posts
4. **Analytics** - Charts showing engagement trends
5. **Inbox** - Sample comments and messages you can interact with
6. **Accounts** - Mock connected accounts (Facebook, Instagram, TikTok)

## Next Steps for Production

To connect real social media accounts:

1. Register apps on each platform:
   - [Facebook for Developers](https://developers.facebook.com/)
   - [Instagram Graph API](https://developers.facebook.com/docs/instagram-api)
   - [TikTok for Developers](https://developers.tiktok.com/)

2. Create `.env.local` file (see `.env.example`)

3. Update adapter implementations in:
   - `services/api/adapters/FacebookAdapter.ts`
   - `services/api/adapters/InstagramAdapter.ts`
   - `services/api/adapters/TikTokAdapter.ts`

4. Implement OAuth flows in account connection UI

## Architecture Highlights

- **Adapter Pattern**: Clean abstraction for platform APIs
- **TypeScript**: Full type safety across the codebase
- **React Query**: Efficient data fetching and caching
- **shadcn/ui**: Beautiful, customizable components
- **Responsive**: Works on mobile and desktop

## Development Commands

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm start        # Run production build
npm run lint     # Run ESLint
```

## File Structure

```
/Users/redmen/Projects/vibeCoding/
├── app/                    # Next.js pages
│   ├── dashboard/         # Dashboard routes
│   ├── globals.css        # Global styles
│   └── layout.tsx         # Root layout
├── components/            # React components
│   ├── ui/               # UI components
│   └── layout/           # Layout components
├── services/             # Business logic
│   └── api/adapters/    # Platform adapters
├── types/                # TypeScript types
├── utils/                # Utility functions
└── contexts/             # React contexts
```

Enjoy building with Vibe Social!
