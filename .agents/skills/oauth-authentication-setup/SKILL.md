---
name: oauth-authentication-setup
description: Configure OAuth 2.0 flows for social platforms, handle token management, implement secure credential storage and refresh mechanisms
compatibility: opencode
metadata:
  audience: developers
  workflow: feature-development
---

# OAuth Authentication & Setup

Configure OAuth 2.0 authentication for social media platforms with secure token management and refresh flows.

## Project Setup
- **Auth Library**: `jose` for JWT handling, `bcrypt` for hashing
- **Platforms**: Instagram (Meta Graph API), TikTok, YouTube, Facebook
- **Storage**: PostgreSQL with encrypted token storage
- **Environment**: Vercel deployment with secure env vars

## OAuth Flow Implementation

### 1. Environment Variables Setup
Required environment variables for each platform:

**Facebook/Instagram**:
```
FACEBOOK_APP_ID=your_app_id
FACEBOOK_APP_SECRET=your_app_secret
FACEBOOK_REDIRECT_URI=https://yourdomain.com/api/auth/facebook/callback
INSTAGRAM_PERMISSIONS=instagram_business_access,pages_read_engagement,pages_manage_metadata
```

**TikTok**:
```
TIKTOK_CLIENT_ID=your_client_id
TIKTOK_CLIENT_SECRET=your_client_secret
TIKTOK_REDIRECT_URI=https://yourdomain.com/api/auth/tiktok/callback
```

**YouTube**:
```
GOOGLE_CLIENT_ID=your_client_id
GOOGLE_CLIENT_SECRET=your_client_secret
GOOGLE_REDIRECT_URI=https://yourdomain.com/api/auth/youtube/callback
```

### 2. Database Schema
```typescript
// db/schema.ts
accounts: {
  id: string;
  userId: string;
  platform: 'instagram' | 'tiktok' | 'youtube' | 'facebook';
  platformUserId: string; // Platform's user ID
  accessToken: string; // Encrypted
  refreshToken?: string; // Encrypted
  tokenType: string; // 'Bearer'
  expiresAt?: Date;
  scope: string[]; // Requested permissions
  platformData: object; // User profile info
  createdAt: Date;
  updatedAt: Date;
  lastUsedAt?: Date;
}

authSessions: {
  id: string;
  code: string; // OAuth code
  state: string; // CSRF token
  platform: string;
  userId?: string; // Populated after auth
  createdAt: Date;
  expiresAt: Date;
}
```

### 3. OAuth Authorization Flow
```typescript
// app/api/auth/[platform]/route.ts
export async function GET(
  request: Request,
  { params }: { params: { platform: string } }
) {
  const state = generateRandomString(32); // CSRF token
  const sessionId = generateId();

  // Store session for later verification
  await db.query(
    `INSERT INTO authSessions (id, code, state, platform, expiresAt)
     VALUES ($1, $2, $3, $4, NOW() + INTERVAL '10 minutes')`,
    [sessionId, '', state, params.platform]
  );

  // Build OAuth authorization URL
  const params = new URLSearchParams({
    client_id: getClientId(params.platform),
    redirect_uri: getRedirectUri(params.platform),
    response_type: 'code',
    state: state,
    scope: getRequiredScopes(params.platform).join(' '),
  });

  const authUrl = `${getAuthEndpoint(params.platform)}?${params.toString()}`;
  return Response.redirect(authUrl);
}
```

### 4. OAuth Callback Handler
```typescript
// app/api/auth/[platform]/callback/route.ts
export async function GET(
  request: Request,
  { params }: { params: { platform: string } }
) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get('code');
  const state = searchParams.get('state');
  const error = searchParams.get('error');

  // Error from platform
  if (error) {
    return Response.redirect(`/auth/error?error=${error}`);
  }

  // Verify state (CSRF protection)
  const session = await db.query(
    `SELECT * FROM authSessions WHERE state = $1 AND platform = $2`,
    [state, params.platform]
  );

  if (!session) {
    return Response.redirect('/auth/error?error=invalid_state');
  }

  // Exchange authorization code for tokens
  const tokens = await exchangeCodeForTokens(code, params.platform);

  // Get user profile info
  const userProfile = await fetchUserProfile(tokens.accessToken, params.platform);

  // Store account (create or update)
  const account = await db.query(
    `INSERT INTO accounts (
      userId, platform, platformUserId, accessToken, refreshToken,
      tokenType, expiresAt, scope, platformData
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    ON CONFLICT (userId, platform) DO UPDATE SET
      accessToken = $4, refreshToken = $5, expiresAt = $7, platformData = $9
    RETURNING *`,
    [
      currentUserId,
      params.platform,
      userProfile.id,
      encryptToken(tokens.accessToken),
      tokens.refreshToken ? encryptToken(tokens.refreshToken) : null,
      tokens.tokenType,
      tokens.expiresIn ? new Date(Date.now() + tokens.expiresIn * 1000) : null,
      tokens.scope,
      userProfile,
    ]
  );

  // Clean up session
  await db.query('DELETE FROM authSessions WHERE id = $1', [session.id]);

  // Redirect to dashboard
  return Response.redirect('/dashboard?connected=' + params.platform);
}
```

### 5. Token Encryption/Decryption
```typescript
// lib/crypto.ts
import crypto from 'crypto';

const algorithm = 'aes-256-gcm';
const encryptionKey = Buffer.from(process.env.ENCRYPTION_KEY!, 'hex');

export function encryptToken(token: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(algorithm, encryptionKey, iv);
  
  let encrypted = cipher.update(token, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

export function decryptToken(encrypted: string): string {
  const [iv, authTag, token] = encrypted.split(':');
  const decipher = crypto.createDecipheriv(
    algorithm,
    encryptionKey,
    Buffer.from(iv, 'hex')
  );
  
  decipher.setAuthTag(Buffer.from(authTag, 'hex'));
  let decrypted = decipher.update(token, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  
  return decrypted;
}
```

### 6. Token Refresh Logic
```typescript
// lib/auth/refreshTokens.ts
export async function refreshAccountTokens(accountId: string) {
  const account = await db.query(
    `SELECT * FROM accounts WHERE id = $1`,
    [accountId]
  );

  if (!account.refreshToken) {
    throw new Error('No refresh token available');
  }

  try {
    const tokens = await refreshTokensForPlatform(
      decryptToken(account.refreshToken),
      account.platform
    );

    // Update tokens in database
    await db.query(
      `UPDATE accounts SET
        accessToken = $1,
        refreshToken = $2,
        expiresAt = $3,
        updatedAt = NOW()
       WHERE id = $4`,
      [
        encryptToken(tokens.accessToken),
        tokens.refreshToken ? encryptToken(tokens.refreshToken) : account.refreshToken,
        new Date(Date.now() + tokens.expiresIn * 1000),
        accountId,
      ]
    );

    return tokens;
  } catch (error) {
    // Token refresh failed - user needs to re-authenticate
    await db.query(
      `UPDATE accounts SET status = 'auth_required' WHERE id = $1`,
      [accountId]
    );
    throw error;
  }
}
```

### 7. Protected API Routes
```typescript
// lib/auth/middleware.ts
export async function requireAuth(request: Request) {
  const token = request.headers.get('authorization')?.split(' ')[1];
  
  if (!token) {
    throw new Error('Missing authentication token');
  }

  try {
    const payload = await jwtVerify(
      token,
      new TextEncoder().encode(process.env.JWT_SECRET!)
    );
    return payload;
  } catch {
    throw new Error('Invalid authentication token');
  }
}

export async function requirePlatformConnection(
  userId: string,
  platform: string
) {
  const account = await db.query(
    `SELECT * FROM accounts 
     WHERE userId = $1 AND platform = $2 AND status != 'auth_required'`,
    [userId, platform]
  );

  if (!account) {
    throw new Error(`Not connected to ${platform}`);
  }

  // Refresh token if expiring soon
  if (account.expiresAt && account.expiresAt < new Date(Date.now() + 3600000)) {
    await refreshAccountTokens(account.id);
  }

  return account;
}
```

### 8. Security Considerations
- **CSRF Protection**: Use state parameter and verify on callback
- **Token Storage**: Encrypt tokens at rest in database
- **Token Expiration**: Refresh before expiration
- **Scope Minimization**: Request only necessary permissions
- **Token Rotation**: Rotate keys periodically
- **Rate Limiting**: Limit auth attempts

### 9. Disconnection Flow
```typescript
// app/api/auth/disconnect/route.ts
export async function POST(request: Request) {
  const { platform } = await request.json();
  
  // Revoke tokens on platform (if supported)
  const account = await requirePlatformConnection(userId, platform);
  
  try {
    await revokePlatformToken(
      decryptToken(account.accessToken),
      platform
    );
  } catch (error) {
    console.error(`Failed to revoke ${platform} token:`, error);
  }

  // Delete local account data
  await db.query(
    `DELETE FROM accounts WHERE userId = $1 AND platform = $2`,
    [userId, platform]
  );

  return Response.json({ success: true });
}
```

## Platform-Specific Notes

### Facebook/Instagram
- Requires app review for production
- Long-lived access tokens (60 days)
- Automatic token refresh supported
- See `docs/app-review/` for requirements

### TikTok
- OAuth token valid 30 days
- Refresh tokens valid 1 year
- Requires TikTok API account

### YouTube
- OAuth token valid 1 hour
- Refresh token valid until revoked
- Supports offline access

## Testing
- Mock OAuth flows in tests
- Test token refresh scenarios
- Test error handling (invalid code, expired tokens)
- Test concurrent token refresh requests

## References
- `docs/api-guides/` - Platform-specific API docs
- `docs/troubleshooting/INSTAGRAM_AUTH_BUG_FIX.md` - Past issues
- OAuth 2.0 specification
