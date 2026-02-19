# Facebook OAuth Setup Guide

This guide will help you set up Facebook OAuth integration for Vibe Social.

## Prerequisites

- A Facebook account
- Access to [Facebook Developers Console](https://developers.facebook.com/)

## Step 1: Create a Facebook App

1. Go to [Facebook Developers](https://developers.facebook.com/)
2. Click **"My Apps"** in the top right
3. Click **"Create App"**
4. Select **"Business"** as the app type
5. Fill in the app details:
   - **App Name**: Vibe Social (or your preferred name)
   - **App Contact Email**: Your email address
6. Click **"Create App"**

## Step 2: Configure Facebook Login

1. In your app dashboard, find **"Facebook Login"** in the left sidebar
2. Click **"Settings"** under Facebook Login
3. Add the following to **"Valid OAuth Redirect URIs"**:
   ```
   http://localhost:3000/api/auth/callback/facebook
   http://localhost:3001/api/auth/callback/facebook
   ```
   
   For production, add:
   ```
   https://yourdomain.com/api/auth/callback/facebook
   ```

4. Click **"Save Changes"**

## Step 3: Add Required Permissions

1. Go to **"App Review"** > **"Permissions and Features"**
2. Request the following permissions:
   - `pages_show_list` - View list of Pages
   - `pages_read_engagement` - Read Page engagement data
   - `pages_manage_posts` - Create, edit and delete Page posts
   - `pages_manage_metadata` - Manage Page settings
   - `pages_read_user_content` - Read user-generated content on Pages
   - `instagram_basic` (Optional) - For Instagram integration
   - `instagram_content_publish` (Optional) - For Instagram posting

**Note**: Some permissions require App Review approval from Facebook.

## Step 4: Get Your App Credentials

1. Go to **"Settings"** > **"Basic"** in your app dashboard
2. Copy your **App ID**
3. Click **"Show"** next to **App Secret** and copy it
4. Keep these credentials secure!

## Step 5: Configure Environment Variables

1. In your project root, create a `.env.local` file (if it doesn't exist)
2. Add the following variables:

```env
# Facebook Configuration
NEXT_PUBLIC_FACEBOOK_APP_ID=your_app_id_here
FACEBOOK_APP_SECRET=your_app_secret_here

# Application URL
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

3. Replace `your_app_id_here` and `your_app_secret_here` with the credentials from Step 4

## Step 6: Test the Integration

1. Start your development server:
   ```bash
   npm run dev
   ```

2. Navigate to `http://localhost:3000/dashboard/accounts`
3. Click **"Connect Account"**
4. Select **"Facebook"**
5. Click **"Connect with Facebook"**
6. You'll be redirected to Facebook to authorize the app
7. After authorization, you'll be redirected back with your connected Pages

## Troubleshooting

### "App Not Set Up" Error

- Make sure you've added Facebook Login to your app
- Verify the redirect URI is correctly configured
- Check that your app is not in Development Mode restrictions

### "Invalid OAuth Redirect URI" Error

- Ensure the redirect URI in Facebook settings exactly matches your callback URL
- Include both `http://localhost:3000` and `http://localhost:3001` if testing on different ports

### No Pages Shown After Authentication

- Make sure you're an admin of at least one Facebook Page
- Verify you granted the `pages_show_list` permission during authorization
- Check the browser console for any error messages

### Permissions Not Working

- Some permissions require App Review approval
- For testing, you can add test users in the app's **"Roles"** section
- Test users can use all permissions without App Review

## Production Deployment

Before deploying to production:

1. **Switch to Live Mode**:
   - Go to app settings and toggle from Development to Live mode
   - This requires completing App Review for advanced permissions

2. **Update Redirect URIs**:
   - Add your production domain to Valid OAuth Redirect URIs
   - Update `NEXT_PUBLIC_APP_URL` in production environment

3. **Secure Your Credentials**:
   - Never commit `.env.local` to version control
   - Use environment variables in your hosting platform
   - Rotate App Secret periodically

4. **Monitor Usage**:
   - Check Facebook's API usage limits
   - Implement rate limiting in your application
   - Monitor for deprecated API versions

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
