# Vibe Social - Architecture Overview

## 🎯 Platform Architecture

**Vibe Social** is a **multi-tenant SaaS platform** for social media management. This document explains the core architecture and how the OAuth flow works.

---

## Multi-Tenant Model

### How It Works

```
┌─────────────────────────────────────────────────────────────┐
│                    VIBE SOCIAL PLATFORM                      │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │         Your Single Facebook App                     │  │
│  │  App ID: 123456789                                  │  │
│  │  App Secret: abc123xyz (secure, server-side only)  │  │
│  └──────────────────────────────────────────────────────┘  │
│                           │                                  │
│                           │ All users connect through        │
│                           │ this single app via OAuth        │
│                           │                                  │
│  ┌────────────┬───────────┴──────────┬────────────────┐   │
│  │            │                      │                 │   │
│  │  User A    │      User B          │     User C      │   │
│  │            │                      │                 │   │
│  │  Pages:    │      Pages:          │     Pages:      │   │
│  │  • Page 1  │      • Page 4        │     • Page 7    │   │
│  │  • Page 2  │      • Page 5        │     • Page 8    │   │
│  │  • Page 3  │      • Page 6        │     • Page 9    │   │
│  └────────────┴──────────────────────┴────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### Key Points

1. **Platform Owner (You)**:
   - Creates ONE Facebook App
   - Configures OAuth redirect URIs
   - Stores App ID and Secret securely in `.env.local`
   - Submits app for Facebook App Review (for production)

2. **Platform Users**:
   - Click "Connect with Facebook" button
   - Authorize YOUR app to access their Pages
   - Do NOT need their own Facebook App credentials
   - Can connect multiple Pages simultaneously

3. **Access Control**:
   - Each user's connected Pages are isolated
   - Users can only see and manage their own Pages
   - Access tokens are stored per user-page combination
   - Proper user authentication prevents cross-user access

---

## Current Architecture (Development)

### Frontend (Next.js 15 App Router)

```
app/
├── dashboard/
│   ├── accounts/page.tsx       # Connect/manage social accounts
│   ├── composer/page.tsx       # Create posts
│   ├── schedule/page.tsx       # View scheduled posts
│   ├── analytics/page.tsx      # View analytics
│   └── inbox/page.tsx          # Manage comments/messages
└── api/
    └── auth/
        └── callback/
            └── facebook/
                └── route.ts     # OAuth callback handler
```

### Data Flow

```
┌──────────────┐
│  User clicks │
│  "Connect"   │
└──────┬───────┘
       │
       ▼
┌────────────────────────────────────────────┐
│  ConnectAccountModal.tsx                   │
│  • Shows "Connect with Facebook" button    │
│  • Redirects to Facebook OAuth URL         │
└──────────────┬─────────────────────────────┘
               │
               ▼
┌────────────────────────────────────────────┐
│  Facebook OAuth Page                       │
│  • User logs in (if needed)                │
│  • User selects Pages to grant access      │
│  • User clicks "Continue"                  │
└──────────────┬─────────────────────────────┘
               │
               ▼
┌────────────────────────────────────────────┐
│  /api/auth/callback/facebook               │
│  • Receives authorization code             │
│  • Exchanges code for access token         │
│  • Fetches user's Facebook Pages           │
│  • Gets page-level access tokens           │
│  • Returns data via URL params             │
└──────────────┬─────────────────────────────┘
               │
               ▼
┌────────────────────────────────────────────┐
│  AccountsPage.tsx                          │
│  • Reads OAuth callback data               │
│  • Saves Pages to AccountsContext          │
│  • Stores in localStorage (dev only!)      │
│  • Shows success notification              │
└────────────────────────────────────────────┘
```

### Storage (Current: Development Only)

**⚠️ WARNING: Current implementation uses `localStorage`**

```typescript
// contexts/AccountsContext.tsx
const [accounts, setAccounts] = useState<SocialAccount[]>(() => {
  // Load from localStorage on mount
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('vibe_social_accounts')
    return saved ? JSON.parse(saved) : []
  }
  return []
})

// Save to localStorage on change
useEffect(() => {
  localStorage.setItem('vibe_social_accounts', JSON.stringify(accounts))
}, [accounts])
```

**Why localStorage is NOT suitable for production:**
- ❌ No data persistence across devices
- ❌ No user isolation (anyone on same browser sees same data)
- ❌ Tokens can be stolen via XSS attacks
- ❌ No backup or recovery options
- ❌ Data lost when clearing browser cache

---

## Production Architecture (TODO)

### Required Changes for Production

#### 1. **User Authentication System**

Implement NextAuth.js for user management:

```typescript
// app/api/auth/[...nextauth]/route.ts
import NextAuth from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'

export const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
    // Add Email/Password, GitHub, etc.
  ],
  callbacks: {
    async session({ session, token }) {
      session.user.id = token.sub
      return session
    },
  },
}

const handler = NextAuth(authOptions)
export { handler as GET, handler as POST }
```

#### 2. **Database Schema**

Replace localStorage with proper database:

```prisma
// prisma/schema.prisma

model User {
  id            String          @id @default(cuid())
  email         String          @unique
  name          String?
  createdAt     DateTime        @default(now())
  updatedAt     DateTime        @updatedAt
  accounts      SocialAccount[]
  posts         Post[]
}

model SocialAccount {
  id                String   @id @default(cuid())
  userId            String
  user              User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  platform          String   // 'facebook', 'instagram', 'tiktok'
  platformAccountId String   // Platform's internal ID
  accountId         String   @unique // Our internal ID
  
  username          String
  displayName       String
  avatarUrl         String?
  followersCount    Int      @default(0)
  
  accessToken       String   @db.Text // Encrypted!
  tokenExpiresAt    DateTime?
  refreshToken      String?  @db.Text // Encrypted!
  
  connectionStatus  String   @default("connected")
  connectedAt       DateTime @default(now())
  lastSyncedAt      DateTime @default(now())
  
  @@unique([userId, platformAccountId])
  @@index([userId])
}

model Post {
  id          String   @id @default(cuid())
  userId      String
  user        User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  content     String   @db.Text
  mediaUrls   String[] // Array of media URLs
  scheduledAt DateTime?
  publishedAt DateTime?
  status      String   // 'draft', 'scheduled', 'published', 'failed'
  
  accountIds  String[] // Which accounts to post to
  
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  
  @@index([userId])
  @@index([scheduledAt])
}
```

#### 3. **Secure Token Storage**

Encrypt access tokens before storing:

```typescript
// lib/encryption.ts
import crypto from 'crypto'

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY! // 32 bytes
const ALGORITHM = 'aes-256-gcm'

export function encryptToken(token: string): string {
  const iv = crypto.randomBytes(16)
  const cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv)
  
  let encrypted = cipher.update(token, 'utf8', 'hex')
  encrypted += cipher.final('hex')
  
  const authTag = cipher.getAuthTag()
  
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`
}

export function decryptToken(encryptedToken: string): string {
  const [ivHex, authTagHex, encrypted] = encryptedToken.split(':')
  
  const iv = Buffer.from(ivHex, 'hex')
  const authTag = Buffer.from(authTagHex, 'hex')
  const decipher = crypto.createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv)
  decipher.setAuthTag(authTag)
  
  let decrypted = decipher.update(encrypted, 'hex', 'utf8')
  decrypted += decipher.final('utf8')
  
  return decrypted
}
```

#### 4. **Updated OAuth Callback**

Store accounts in database, associated with authenticated user:

```typescript
// app/api/auth/callback/facebook/route.ts
import { getServerSession } from 'next-auth'
import { prisma } from '@/lib/prisma'
import { encryptToken } from '@/lib/encryption'

export async function GET(request: NextRequest) {
  const session = await getServerSession(authOptions)
  
  if (!session?.user?.id) {
    return NextResponse.redirect(
      `${appUrl}/dashboard/accounts?error=unauthorized&message=Please log in first`
    )
  }
  
  // ... exchange code for token ...
  
  // Save to database instead of returning via URL
  for (const page of pages) {
    await prisma.socialAccount.upsert({
      where: {
        userId_platformAccountId: {
          userId: session.user.id,
          platformAccountId: page.id,
        },
      },
      create: {
        userId: session.user.id,
        platform: 'facebook',
        platformAccountId: page.id,
        accountId: `facebook_${page.id}`,
        username: `@${page.name.toLowerCase().replace(/\s+/g, '')}`,
        displayName: page.name,
        avatarUrl: page.picture?.data?.url,
        followersCount: page.followers_count || 0,
        accessToken: encryptToken(page.access_token), // Encrypted!
        connectionStatus: 'connected',
      },
      update: {
        accessToken: encryptToken(page.access_token),
        lastSyncedAt: new Date(),
      },
    })
  }
  
  return NextResponse.redirect(`${appUrl}/dashboard/accounts?success=true`)
}
```

#### 5. **Protected API Routes**

Ensure only authenticated users can access their own data:

```typescript
// app/api/accounts/route.ts
import { getServerSession } from 'next-auth'
import { prisma } from '@/lib/prisma'

export async function GET() {
  const session = await getServerSession(authOptions)
  
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  
  const accounts = await prisma.socialAccount.findMany({
    where: { userId: session.user.id },
    select: {
      id: true,
      accountId: true,
      platform: true,
      username: true,
      displayName: true,
      avatarUrl: true,
      followersCount: true,
      connectionStatus: true,
      connectedAt: true,
      lastSyncedAt: true,
      // DO NOT return accessToken to client!
    },
  })
  
  return NextResponse.json(accounts)
}
```

---

## Adapter Pattern

The platform uses the **Adapter Pattern** to abstract platform-specific APIs.

### Structure

```
services/api/adapters/
├── BaseAdapter.ts           # Abstract interface
├── AdapterFactory.ts        # Factory for creating adapters
├── FacebookAdapter.ts       # Facebook Graph API implementation
├── InstagramAdapter.ts      # Instagram Graph API (TODO)
└── TikTokAdapter.ts         # TikTok API (TODO)
```

### Usage Example

```typescript
// Server-side only!
import { AdapterFactory } from '@/services/api/adapters/AdapterFactory'
import { decryptToken } from '@/lib/encryption'

// Get account from database
const account = await prisma.socialAccount.findUnique({
  where: { accountId: 'facebook_123456' }
})

// Decrypt token (server-side only!)
const accessToken = decryptToken(account.accessToken)

// Create adapter
const adapter = AdapterFactory.getAdapter(
  'facebook',
  accessToken,
  account.accountId,
  account.platformAccountId // pageId for Facebook
)

// Use adapter to post
const result = await adapter.schedulePost({
  content: 'Hello from Vibe Social!',
  mediaUrls: [],
  scheduledAt: new Date('2024-12-25T10:00:00Z'),
  accountIds: ['facebook_123456'],
})
```

---

## Security Checklist

### ✅ Current Implementation
- ✅ App Secret stored server-side only (`.env.local`)
- ✅ OAuth state parameter for CSRF protection
- ✅ HTTPS required for production OAuth
- ✅ Access tokens never exposed in client-side code

### ⚠️ TODO for Production
- ❌ User authentication (NextAuth.js)
- ❌ Database storage with encryption
- ❌ Token expiration handling
- ❌ Token refresh mechanism
- ❌ Rate limiting on API routes
- ❌ Input validation and sanitization
- ❌ GDPR compliance (data deletion)
- ❌ Audit logging
- ❌ Error monitoring (Sentry)

---

## Environment Variables

### Development

```env
# Platform Facebook App (YOUR credentials)
NEXT_PUBLIC_FACEBOOK_APP_ID=123456789
FACEBOOK_APP_SECRET=abc123def456

# App URL
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Database (when you add it)
DATABASE_URL=postgresql://localhost:5432/vibe_social

# Encryption (for token storage)
ENCRYPTION_KEY=your-32-byte-encryption-key-here

# NextAuth (for user authentication)
NEXTAUTH_SECRET=your-nextauth-secret-here
NEXTAUTH_URL=http://localhost:3000
```

### Production

```env
# Same variables, different values
NEXT_PUBLIC_FACEBOOK_APP_ID=prod_app_id
FACEBOOK_APP_SECRET=prod_app_secret
NEXT_PUBLIC_APP_URL=https://app.vibesocial.com
DATABASE_URL=postgresql://prod-server/vibe_social
ENCRYPTION_KEY=production-encryption-key
NEXTAUTH_SECRET=production-nextauth-secret
NEXTAUTH_URL=https://app.vibesocial.com
```

**NEVER commit `.env.local` or `.env.production` to git!**

---

## Next Steps

1. ✅ **Set up your Facebook App** (follow `FACEBOOK_OAUTH_SETUP.md`)
2. ✅ **Configure `.env.local`** with your App ID and Secret
3. ✅ **Test OAuth flow** locally
4. ⏳ **Implement user authentication** (NextAuth.js)
5. ⏳ **Add database** (PostgreSQL + Prisma recommended)
6. ⏳ **Implement token encryption**
7. ⏳ **Submit for Facebook App Review**
8. ⏳ **Deploy to production**

---

## Resources

- [Facebook OAuth Documentation](https://developers.facebook.com/docs/facebook-login/)
- [NextAuth.js Documentation](https://next-auth.js.org/)
- [Prisma Documentation](https://www.prisma.io/docs/)
- [Next.js 15 Documentation](https://nextjs.org/docs)
