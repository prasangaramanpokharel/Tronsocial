# Facebook OAuth Setup Guide - Multi-Tenant SaaS Platform

This guide will help you set up **your platform's** Facebook OAuth integration for Vibe Social.

## 🎯 Important: Architecture Overview

**Vibe Social uses a multi-tenant SaaS architecture:**

- **YOU (Platform Owner)** create ONE Facebook App
- **ALL users** connect through YOUR app via OAuth
- Users **do NOT** need their own Facebook App IDs or Secrets
- Users simply click "Connect with Facebook" and authorize their Pages
- Your app receives access tokens to manage content on behalf of users

This is the standard approach used by platforms like Buffer, Hootsuite, and Later.

## Prerequisites

- A Facebook account
- Admin access to at least one Facebook Page (for testing)
- Access to [Facebook Developers Console](https://developers.facebook.com/)

## Step 1: Create Your Platform's Facebook App

1. Go to [Facebook Developers](https://developers.facebook.com/)
2. Click **"My Apps"** in the top right
3. Click **"Create App"**
4. Select **"Business"** or **"Consumer"** as the app type
5. Fill in the app details:
   - **App Name**: Vibe Social Platform (or your preferred name)
   - **App Contact Email**: Your business email address
   - **Business Account** (Optional): Link to your Facebook Business account
6. Click **"Create App"**

**Important**: This is YOUR platform's app that ALL users will connect through.

## Step 2: Add Facebook Login Product

1. In your app dashboard, click **"Add Product"** or find **"Facebook Login"** in the products list
2. Click **"Set Up"** on Facebook Login
3. Choose **"Web"** as your platform
4. Skip the quickstart guide (we've already implemented it)
5. Go to **"Facebook Login"** > **"Settings"** in the left sidebar
6. Add the following to **"Valid OAuth Redirect URIs"**:
   
   **For Development:**
   ```
   http://localhost:3000/api/auth/callback/facebook
   ```
   
   **For Production (add later):**
   ```
   https://yourdomain.com/api/auth/callback/facebook
   https://www.yourdomain.com/api/auth/callback/facebook
   ```

7. **Important Settings**:
   - Enable **"Login from Devices"**: OFF (not needed)
   - Enable **"Use Strict Mode for Redirect URIs"**: ON (recommended for security)
   - **Client OAuth Login**: ON
   - **Web OAuth Login**: ON
   - **Force Web OAuth Reauthentication**: OFF
   - **Embedded Browser OAuth Login**: OFF

8. Click **"Save Changes"**

## Step 3: Add Required Permissions

### Development Mode Permissions

While your app is in **Development Mode**, you have access to these permissions automatically:

- ✅ `pages_show_list` - View list of Pages user manages
- ✅ `pages_read_engagement` - Read Page engagement data
- ✅ `pages_manage_posts` - Create, edit and delete Page posts
- ✅ `pages_manage_metadata` - Manage Page settings
- ✅ `pages_read_user_content` - Read user-generated content on Pages

### Testing in Development Mode

1. Go to **"Roles"** in your app's left sidebar
2. Add yourself and test users as **"Administrators"**, **"Developers"**, or **"Testers"**
3. Anyone with a role can test the OAuth flow without App Review
4. Only people with roles can use your app while in Development Mode

### Production: App Review Required

Before going live to the public, you'll need App Review for:

1. Go to **"App Review"** > **"Permissions and Features"**
2. Request these permissions:
   - `pages_show_list`
   - `pages_read_engagement`
   - `pages_manage_posts`
   - `pages_manage_metadata`
   - `pages_read_user_content`

3. Provide Facebook with:
   - **Detailed description** of how you use each permission
   - **Screencast video** showing the OAuth flow and features
   - **Privacy Policy URL**
   - **Terms of Service URL**

**Note**: App Review can take 3-7 days. Plan accordingly before public launch.

## Step 4: Get Your Platform's App Credentials

1. Go to **"Settings"** > **"Basic"** in your app dashboard
2. Copy your **App ID** - this is your platform's identifier
3. Click **"Show"** next to **App Secret** and copy it
4. **CRITICAL**: Keep these credentials SECRET! 
   - Never share them publicly
   - Never commit them to git
   - These control access to your entire platform

## Step 5: Configure Your Platform's Environment Variables

1. In your project root, copy the example file:
   ```bash
   cp .env.example .env.local
   ```

2. Edit `.env.local` and add your credentials:

```env
# ============================================
# PLATFORM FACEBOOK APP CREDENTIALS
# ============================================
# These are YOUR platform credentials - NOT your users'
# All users connect through this single app

NEXT_PUBLIC_FACEBOOK_APP_ID=1234567890123456
FACEBOOK_APP_SECRET=abcdef1234567890abcdef1234567890

# Application URL (update for production)
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

3. **Never commit `.env.local`** to version control!

4. Restart your development server after changing environment variables

## Step 6: Test the OAuth Flow

1. Start your development server:
   ```bash
   npm run dev
   ```

2. Navigate to `http://localhost:3000/dashboard/accounts`

3. Click **"Connect Account"** button

4. Click **"Connect with Facebook"** button (the big blue button)

5. You'll be redirected to Facebook's authorization page

6. **Authorize the app** and select which Pages you want to manage

7. After authorization, you'll be redirected back to your app

8. Your connected Facebook Pages should appear in the accounts list!

### What Happens During OAuth:

1. User clicks "Connect with Facebook"
2. Redirected to Facebook with your platform's App ID
3. User logs in to Facebook (if not already logged in)
4. User selects which Pages to grant access to
5. Facebook redirects back to `/api/auth/callback/facebook` with authorization code
6. Your server exchanges code for access tokens (one per Page)
7. Page data + tokens are returned to frontend
8. Pages are saved to user's account

### Expected Result:

You should see:
- ✅ Page name and profile picture
- ✅ Follower count
- ✅ "Connected" status badge
- ✅ Ability to select Page in Composer for posting

## Troubleshooting

### "App Not Set Up" Error

**Cause**: Facebook Login product not properly configured

**Solution**:
- Verify Facebook Login is added to your app
- Check that redirect URI is in Valid OAuth Redirect URIs list
- Ensure redirect URI matches exactly (including http/https)
- Make sure app is in Development Mode with you as a test user

### "Invalid OAuth Redirect URI" Error

**Cause**: Redirect URI mismatch

**Solution**:
- Compare callback URL in browser with Facebook settings
- Must match exactly: `http://localhost:3000/api/auth/callback/facebook`
- Check for trailing slashes, http vs https, www vs non-www
- Restart dev server after changing `.env.local`

### "Can't Load URL: The domain of this URL isn't included in the app's domains"

**Cause**: App domain not configured

**Solution**:
- Go to **Settings** > **Basic**
- Add `localhost` to **App Domains** (for development)
- Add your production domain for live deployment
- Add `http://localhost:3000` to **Site URL**

### No Pages Shown After Authentication

**Cause**: User doesn't manage any Pages or permissions not granted

**Solution**:
- Make sure you're an **admin** of at least one Facebook Page
- During OAuth, ensure you checked the Pages you want to connect
- Verify `pages_show_list` permission was granted
- Check browser console and server logs for errors
- Try disconnecting and reconnecting

### "This app is in Development Mode"

**Cause**: App hasn't been switched to Live mode

**Solution**:
- This is **normal for testing**
- Add yourself as Administrator/Developer/Tester in **Roles**
- Only users with roles can access app in Development Mode
- Switch to Live mode only after App Review approval

### Environment Variables Not Working

**Cause**: `.env.local` not loaded or typos

**Solution**:
```bash
# Check if file exists
ls -la .env.local

# Verify variable names match exactly
# NEXT_PUBLIC_FACEBOOK_APP_ID (not FACEBOOK_APP_ID)
# FACEBOOK_APP_SECRET

# Restart dev server after any changes
npm run dev
```

### Access Token Expires

**Cause**: Facebook tokens have expiration times

**Solution**:
- Page tokens are long-lived (60 days) but still expire
- Implement token refresh logic
- Ask users to reconnect when tokens expire
- Store token expiration time and refresh proactively

### "Invalid App ID" in Browser Console

**Cause**: App ID not loaded from environment variables

**Solution**:
- Check that `NEXT_PUBLIC_FACEBOOK_APP_ID` is in `.env.local`
- Must start with `NEXT_PUBLIC_` to be available in browser
- No spaces, quotes, or special characters around value
- Restart dev server after adding

### Users Can't See the App

**Cause**: App in Development Mode restricts access

**Solution**:
- Add users as Testers in **Roles** section
- They'll receive email invitation to test app
- OR complete App Review and switch to Live mode
- Development Mode = Only role users can access

## Production Deployment Checklist

Before deploying to production:

### 1. **Complete App Review**
   - Submit your app for review with required permissions
   - Provide privacy policy and terms of service
   - Include demo video showing OAuth flow
   - Wait for Facebook approval (3-7 days)

### 2. **Switch to Live Mode**
   - Go to app settings
   - Toggle from **Development** to **Live** mode
   - Only possible after App Review approval

### 3. **Update OAuth Redirect URIs**
   - Add production domain to Valid OAuth Redirect URIs
   - Example: `https://app.vibesocial.com/api/auth/callback/facebook`
   - Keep localhost URLs for continued development

### 4. **Update Environment Variables**
   - Set `NEXT_PUBLIC_APP_URL` to your production domain
   - Use your hosting platform's environment variable system
   - Never expose `FACEBOOK_APP_SECRET` to the client

### 5. **Implement Database Storage**
   - Replace `localStorage` with proper database
   - Store user sessions and connected accounts
   - Implement token refresh mechanism
   - Add encryption for sensitive tokens

### 6. **Add User Authentication**
   - Implement NextAuth.js or similar
   - Associate Facebook Pages with authenticated users
   - Each user has their own set of connected Pages
   - Implement proper session management

### 7. **Security Measures**
   - Enable HTTPS (required for production OAuth)
   - Implement rate limiting
   - Add CSRF protection
   - Validate all redirect URIs
   - Rotate App Secret periodically
   - Monitor for suspicious activity

### 8. **Monitoring & Compliance**
   - Set up error logging (Sentry, LogRocket, etc.)
   - Monitor Facebook API rate limits
   - Stay updated on API version changes
   - Comply with Facebook Platform Policy
   - Implement proper data deletion on user request

## Additional Resources

- [Facebook Graph API Documentation](https://developers.facebook.com/docs/graph-api/)
- [Facebook Login for Business](https://developers.facebook.com/docs/facebook-login/overview)
- [Facebook Pages API](https://developers.facebook.com/docs/pages-api/)
- [App Review Process](https://developers.facebook.com/docs/app-review)

## Need Help?

If you encounter issues:

1. Check the [Facebook Developers Community](https://developers.facebook.com/community/)
2. Review the error messages in the browser console
3. Check the Next.js server logs
4. Verify all environment variables are set correctly
