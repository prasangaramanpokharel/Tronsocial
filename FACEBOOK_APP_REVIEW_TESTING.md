# Facebook App Review - Testing Guide

Quick reference for verifying each feature works before recording screencasts.

---

## 1. Analytics Testing (instagram_manage_insights)

### What to Check
- [ ] Analytics page loads
- [ ] Instagram account metrics display (impressions, reach, engagement)
- [ ] Date filters work (7/30/90 days)
- [ ] No error messages appear

### Test URL
```
http://localhost:3000/dashboard/analytics
```

### Expected Data to Show
- **Impressions**: Number of times your posts were shown
- **Reach**: Number of unique people who saw your posts
- **Engagement Rate**: (likes + comments + shares) / reach
- **Follower Growth**: New followers this period

### If Error Appears
If you see "Unable to load analytics right now":
1. Check Instagram account is Business Account (not personal)
2. Verify `instagram_manage_insights` permission is requested in app
3. Run test endpoint (see below)
4. Check console for API errors

### Test Endpoint
```bash
curl http://localhost:3000/api/v1/analytics/instagram?accountId=YOUR_ACCOUNT_ID \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Expected Response**:
```json
{
  "data": {
    "impressions": 1234,
    "reach": 567,
    "engagementRate": 0.15,
    "followerGrowth": 45
  }
}
```

---

## 2. DMs/Messages Testing (instagram_manage_messages)

### What to Check
- [ ] DMs page loads without "permission required" error
- [ ] Conversations list displays
- [ ] Can click and open a conversation
- [ ] Message thread shows
- [ ] Can type and send a reply
- [ ] Reply appears immediately
- [ ] No "invalid appsecret_proof" errors

### Test URL
```
http://localhost:3000/dashboard/inbox/dm
```

### How to Test
1. **Go to DMs page**
2. **Select Instagram account** from top dropdown
3. **Look for existing conversations** (if you have none, send yourself a message from another Instagram account)
4. **Click a conversation** to open it
5. **Type a reply** in the message box
6. **Click Send** button
7. **Verify message appears** immediately with "Sent" status

### If Error Appears
If you see "Instagram Messaging permission required":
1. App needs to request `instagram_manage_messages` permission
2. Make sure you've authorized this permission in OAuth flow
3. Check Facebook app settings → Permissions and Features

### If "Invalid appsecret_proof" Error
- ✅ This is already fixed in your code!
- If you see it, clear cache and re-authorize the app

### Test Endpoint
```bash
curl http://localhost:3000/api/v1/social/instagram/messages?accountId=YOUR_ACCOUNT_ID \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Expected Response**:
```json
{
  "data": [
    {
      "id": "msg_123",
      "sender": "username",
      "message": "Hello!",
      "timestamp": "2026-04-08T12:00:00Z"
    }
  ]
}
```

---

## 3. Posts Testing (content_publish)

### What to Check
- [ ] Can access Create/Composer page
- [ ] Can select Instagram as platform
- [ ] Can upload image
- [ ] Can write caption
- [ ] Can click "Publish" or "Schedule"
- [ ] Post appears on Instagram (within 2 minutes)

### Test URL
```
http://localhost:3000/dashboard/create
```

### How to Test
1. **Click "Create"** in sidebar
2. **Select "Post"** type (not Story/Reel)
3. **Choose Instagram** as platform
4. **Upload a test image** (JPG, PNG, < 8MB)
5. **Write a test caption** (e.g., "Test post for App Review")
6. **Click "Publish Now"** (not Schedule)
7. **Wait for success message**
8. **Go to your Instagram** (browser or app)
9. **Verify post appears** in your feed with the same caption and image

### If Error Appears
If publish fails:
1. Check `content_publish` permission is requested
2. Verify you're using an Instagram Business Account
3. Check image size and format (JPG/PNG, < 8MB)
4. Try with a smaller test image first

### Test Endpoint
```bash
curl -X POST http://localhost:3000/api/v1/posts/instagram \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "caption": "Test post",
    "accountId": "YOUR_ACCOUNT_ID",
    "imageUrl": "https://example.com/image.jpg"
  }'
```

---

## 4. Account Connection Testing (instagram_business_basic)

### What to Check
- [ ] Can connect Instagram Business Account
- [ ] Account name displays
- [ ] Profile picture shows
- [ ] No errors during OAuth flow

### Test URLs
```
http://localhost:3000/dashboard/settings/accounts
http://localhost:3000/dashboard/accounts
```

### How to Test
1. **Go to Settings → Accounts**
2. **Click "Connect Instagram Account"**
3. **Sign in with Instagram** (Business Account, not personal)
4. **Authorize permissions** when asked
5. **Return to app**
6. **Verify account appears** in list with:
   - Account name
   - Profile picture
   - "Connected" status

### If Error Appears
- Make sure you're using a Business Account, not a personal Instagram account
- If you only have a personal account, convert it to Business in Instagram settings first
- Clear browser cache and try again

---

## 5. Full Permission Test Endpoint

### Run All Tests at Once
```bash
curl http://localhost:3000/api/v1/test/instagram-review \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Expected Response** (all should be "PASSED"):
```json
{
  "tests": [
    {
      "permission": "instagram_business_basic",
      "status": "PASSED",
      "details": "Successfully retrieved account info"
    },
    {
      "permission": "instagram_basic",
      "status": "PASSED",
      "details": "User authenticated"
    },
    {
      "permission": "instagram_manage_insights",
      "status": "PASSED",
      "details": "Retrieved 1234 impressions"
    },
    {
      "permission": "instagram_manage_messages",
      "status": "PASSED",
      "details": "Retrieved 5 conversations"
    },
    {
      "permission": "instagram_business_manage_messages",
      "status": "PASSED",
      "details": "Business messaging enabled"
    }
  ]
}
```

If any test fails, it means that permission isn't working yet.

---

## Testing Checklist (Before Recording)

### Pre-Recording
- [ ] Run full test endpoint - all permissions pass
- [ ] Analytics page loads and shows data
- [ ] DMs page loads and shows conversations
- [ ] Can send a test reply in DMs
- [ ] Can publish a test post to Instagram
- [ ] Account displays in Settings

### Screen Recording
- [ ] High quality (1080p)
- [ ] Clear, stable screen
- [ ] No sensitive PII visible
- [ ] Speak clearly (optional narration helps)
- [ ] Show complete flows (login → feature → success)
- [ ] Show real data (not empty lists)

### After Recording
- [ ] Convert to MP4 format
- [ ] Under 100MB file size
- [ ] Play back and verify audio/video is clear
- [ ] Ready to upload to Facebook Developer

---

## Troubleshooting

### "Permission required" message
**Cause**: Permission hasn't been granted yet  
**Fix**: Re-authorize app, ensure permission is requested in OAuth flow

### Analytics shows no data
**Cause**: Account has no Instagram activity yet  
**Fix**: Use an Instagram account with actual posts/followers  
**Or**: Request older date range (90 days instead of 7)

### DMs not loading
**Cause**: appsecret_proof issue (fixed in your code)  
**Fix**: Clear cookies and re-login, or refresh page

### Post won't publish
**Cause**: Wrong account type or permission issue  
**Fix**: Verify account is Business Account, check `content_publish` permission

### App says "Not authorized"
**Cause**: Token expired  
**Fix**: Logout and login again

---

## Need Help?

If a feature isn't working:

1. **Check browser console** for error messages (F12 → Console tab)
2. **Check network tab** to see what API calls are failing
3. **Try the test endpoints** above to isolate the problem
4. **Clear cookies** and re-login
5. **Test with a different Instagram account** (might be account-specific issue)

---

**Record screencasts from this testing guide → Upload to Facebook App Review → Submit! 🚀**
