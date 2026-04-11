# Fix: Instagram Direct Messages Permission Error

## Problem

You're seeing this error when trying to access DMs:

```
Instagram Messaging permission required
The instagram_business_manage_messages permission must be enabled in your Meta app before Instagram DMs can be read.
```

## Root Cause

The `instagram_business_manage_messages` permission requires **Facebook App Review approval** before it can be used. This is a Meta security requirement - you can't use messaging features without explicit approval from Meta.

---

## Solution: Request Permission in Facebook App Review

### Step 1: Go to Meta Developers Console

1. Open: https://developers.facebook.com/
2. Click **"My Apps"** (top right)
3. Select your app (Social Media Manager)

### Step 2: Navigate to App Review

1. In the left sidebar, scroll down and click **"Review"**
2. Click **"App Review"** (should show a blue section)
3. Click **"Permissions and Features"** tab

### Step 3: Find and Request Permission

1. Look for **`instagram_business_manage_messages`** in the list
2. Click the **"Get advanced access"** button next to it
3. A form will appear asking you to:

   **Describe how your app uses this permission:**
   ```
   Social Media Manager uses instagram_business_manage_messages to allow users 
   to read and respond to Instagram Direct Messages from a unified dashboard. 
   This enables users to manage customer conversations across multiple Instagram 
   business accounts without leaving our application, improving response times 
   and customer engagement.
   ```

4. **Upload a screencast** showing:
   - Your app's Inbox/DMs page
   - A conversation opened
   - Sending a reply message
   - The reply appearing successfully

5. Check the box: **"I agree to comply with allowed usage"**

6. Click **"Submit for Review"**

### Step 4: Wait for Approval

- **Expected wait time**: 3-7 business days
- **You will receive an email** when approved or if they need more info
- **Check the status** at: Meta Developers → App Review → Permissions

### Step 5: Reconnect Your Instagram Account

Once approved:

1. Go to your app: http://localhost:3000/dashboard/settings/accounts
2. Click **"Disconnect"** on your Instagram account
3. Click **"Connect Instagram Account"**
4. Re-authorize with Instagram
5. The new permission will be automatically included

---

## What NOT to Do

❌ Don't try to send messages without approval - the API will reject them  
❌ Don't proceed to submit your app for general review without this permission first  
❌ Don't modify the app to bypass the permission requirement  

---

## Test After Approval

Once Meta approves the permission and you reconnect:

1. Go to **http://localhost:3000/test/instagram-permissions**
2. Click **"Run Tests"** button
3. All 4 permissions should show as "✅ Working":
   - Content Publishing
   - Analytics & Insights
   - Comment Management
   - ✅ **Direct Messages** (will work after approval)

---

## Why Is This Required?

Meta requires app review for messaging permissions because:
- Direct messages are sensitive (private user data)
- Meta needs to verify your app complies with their policies
- It prevents spam and abuse of the messaging system
- It protects user privacy

---

## How Long Do I Wait?

- **Initial submission**: 3-7 business days usually
- **If Meta asks questions**: Add 1-3 days for reply
- **If approved on first try**: Could be as quick as 1-2 days
- **Peak times** (holidays, etc): May take longer

---

## Screenshot to Include

When you submit, use this test page screenshot:  
**http://localhost:3000/test/instagram-permissions**

This proves your app:
- Has proper permission testing
- Is production-ready
- Follows Meta's guidelines

---

## Checklist Before Submitting to Meta

- [ ] You have an Instagram Business Account (not personal)
- [ ] Account has at least 1 message conversation (for screenshot)
- [ ] You've recorded a video showing DMs working (post-approval, you'll show this)
- [ ] You've written the use case description (see above)
- [ ] You're ready to wait 3-7 days for approval
- [ ] You'll disconnect/reconnect after approval

---

## Current Status

**Before Approval**: ⚠️ DMs show permission error (expected)  
**After Approval**: ✅ DMs will work fully  

**Next Steps**:
1. ✅ Submit to Meta App Review
2. ⏳ Wait for approval (3-7 days)
3. ✅ Reconnect Instagram account
4. ✅ Use DMs feature

---

**Need help with the screencast video?** See `FACEBOOK_APP_REVIEW_TESTING.md` → "2. DMs/Messages Testing"
