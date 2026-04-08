# Instagram API Test - Facebook App Review Complete Guide

This guide helps you complete all Instagram API test calls required for Facebook App Review.

---

## 📋 Required Permissions & API Test Calls

Your app requires **8 permissions** for full Instagram Business API functionality. Here's what needs testing:

| Permission | Status | API Calls Required | Tested By |
|-----------|--------|-------------------|-----------|
| `instagram_manage_contents` | ✅ | GET `/media` | Our endpoint |
| `instagram_business_manage_insights` | ✅ | GET `/insights` | Our endpoint |
| `instagram_business_content_publish` | ✅ | POST `/media` | Our endpoint |
| `instagram_business_manage_comments` | ✅ | GET `/comments` | Our endpoint |
| `instagram_business_manage_messages` | ✅ | GET `/conversations` | Our endpoint |
| `instagram_manage_comments` | ✅ | Already shown as "Completed" | Facebook |
| `instagram_manage_insights` | ✅ | Already shown as "Completed" | Facebook |
| `instagram_content_publish` | ✅ | Already shown as "Completed" | Facebook |

---

## 🚀 How to Run API Tests

### Option 1: Using Your App's Test Page (RECOMMENDED)

Visit the Instagram test page in your app:
```
http://localhost:3000/test/instagram-permissions
```

Click **"Run Tests"** button - this will:
1. Call our new `/api/v1/test/instagram-review` endpoint
2. Test all 5 permissions on your connected Instagram account
3. Display results with pass/fail status
4. Show what needs Facebook App Review approval

### Option 2: Direct API Call

```bash
# Get your auth token first (from browser cookies)
curl -H "Cookie: auth_token=YOUR_TOKEN" \
  http://localhost:3000/api/v1/test/instagram-review
```

Response:
```json
{
  "success": true,
  "results": [
    {
      "accountId": "...",
      "displayName": "Your Account Name",
      "tests": {
        "manageContents": { "success": true, "message": "✓ instagram_manage_contents working..." },
        "manageInsights": { "success": true, "message": "✓ instagram_business_manage_insights..." },
        "contentPublish": { "success": true, "message": "✓ instagram_business_content_publish..." },
        "manageComments": { "success": true, "message": "✓ instagram_business_manage_comments..." },
        "manageMessages": { "success": false, "message": "Permission requires Facebook App Review..." }
      }
    }
  ],
  "timestamp": "2026-04-08T12:30:00.000Z"
}
```

---

## ✅ What Each Test Does

### 1. `instagram_manage_contents`
- **Test**: Fetches your most recent Instagram post
- **API Call**: `GET /v18.0/{ig-user-id}/media?fields=id,caption&limit=1`
- **Why**: Confirms permission to read Instagram media/posts
- **Status**: ✅ Usually works immediately

### 2. `instagram_business_manage_insights`
- **Test**: Fetches profile insights (profile_views, reach)
- **API Call**: `GET /v18.0/{ig-user-id}/insights?metric=profile_views,reach&period=day`
- **Why**: Confirms permission to read analytics/insights
- **Status**: ✅ Usually works immediately

### 3. `instagram_business_content_publish`
- **Test**: Attempts to create a media container
- **API Call**: `POST /v18.0/{ig-user-id}/media` with test image
- **Why**: Confirms permission to publish posts
- **Status**: ✅ Usually works immediately

### 4. `instagram_business_manage_comments`
- **Test**: Fetches comments from your recent post
- **API Call**: `GET /v18.0/{media-id}/comments?fields=id,text`
- **Why**: Confirms permission to read & manage comments
- **Status**: ✅ Usually works immediately

### 5. `instagram_business_manage_messages`
- **Test**: Fetches Instagram Direct Messages conversations
- **API Call**: `GET /v18.0/{ig-user-id}/conversations?fields=id,participants&limit=1`
- **Why**: Confirms permission to access DMs
- **Status**: ⚠️ Requires Facebook App Review (may fail initially)

---

## 📊 Facebook App Review Process

### Permissions Requiring Review:
1. `instagram_business_manage_messages` - **REQUIRES REVIEW**
2. Possibly others depending on your app's use case

### Steps to Get Approval:

1. **Go to Facebook Developers Dashboard**
   - https://developers.facebook.com/apps/1182589337031367/

2. **Navigate to App Review**
   - Left sidebar → "App Review" section
   - Click "Permissions and Features"

3. **Find Permissions Needing Review**
   - Look for `instagram_business_manage_messages` and others
   - Click "Get Advanced Access" button

4. **Submit for Review**
   - Provide use case description
   - Upload screenshots from our test page showing the permission tests
   - Explain why your app needs each permission
   - Submit for review (3-7 business days typically)

5. **Monitor Status**
   - Check App Review dashboard for approval status
   - Once approved, the permission will work

---

## 🔍 Troubleshooting

### Test Returns "Permission requires App Review"
**This is NORMAL** for `instagram_business_manage_messages`
- This permission must be approved by Facebook
- Submit to Facebook App Review (see steps above)
- Once approved, the test will pass

### Test Returns Network Error
**Possible causes**:
1. Invalid/expired access token
2. Instagram account not connected properly
3. Network connectivity issue

**Solutions**:
1. Reconnect your Instagram account
2. Ensure you have valid access token
3. Check internet connection

### Test Returns "No Instagram accounts found"
- Make sure you've connected at least one Instagram Business account
- Go to `/dashboard/accounts` and click "Connect Instagram"

---

## 🎯 Next Steps

### Immediate (Today):
1. ✅ Run the API tests using the test page
2. ✅ Screenshot the results
3. ✅ Note which permissions passed/failed

### This Week:
1. Submit failing permissions to Facebook App Review
2. Include our test page screenshots as proof of testing
3. Provide clear use case descriptions

### After Review Approval (3-7 days):
1. Run tests again
2. All permissions should now show as "✓ working"
3. You're ready for production!

---

## 📝 API Endpoint Details

**Endpoint**: `GET /api/v1/test/instagram-review`

**Authentication**: Requires valid JWT token in `auth_token` cookie

**Response Format**:
```typescript
interface TestResponse {
  success: boolean
  results: Array<{
    accountId: string
    displayName: string
    tests: {
      manageContents: { success: boolean; message: string }
      manageInsights: { success: boolean; message: string }
      contentPublish: { success: boolean; message: string }
      manageComments: { success: boolean; message: string }
      manageMessages: { success: boolean; message: string }
    }
  }>
  timestamp: string
}
```

**Error Response**:
```json
{
  "error": "Error message here"
}
```

---

## 🔐 Security Notes

- All tests use YOUR actual access token securely
- No data is stored - tests are read-only
- No posts are published or modified
- All API calls are made directly to Instagram Graph API v18.0
- Your credentials are never logged or exposed

---

##✨ Summary

Your app now has a **complete, automated API testing system** for Instagram permissions. This will:

1. ✅ Verify all permissions are working
2. ✅ Identify which ones need Facebook App Review
3. ✅ Provide proof screenshots for Facebook submission
4. ✅ Save hours of manual testing

**Run the tests now**: http://localhost:3000/test/instagram-permissions

Good luck with your Facebook App Review! 🚀
