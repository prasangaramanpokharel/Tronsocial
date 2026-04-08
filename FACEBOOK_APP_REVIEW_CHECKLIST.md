# Facebook App Review Submission Checklist

**App**: Social Media Manager  
**Date**: April 8, 2026  
**Status**: Ready for submission  

---

## Pre-Submission Requirements ✅

- [x] Production build completes without errors (9.9 seconds)
- [x] ESLint: 0 errors, 0 warnings
- [x] TypeScript: 0 compilation errors
- [x] All Instagram API bugs fixed (appsecret_proof, analytics, DMs)
- [x] App is publicly accessible for reviewer testing
- [x] All test/debug pages available at `/test/instagram-*` routes

---

## Permission 1: `instagram_business_basic`

### What This Permission Does
Allows your app to access basic Instagram Business Account information (username, bio, profile picture, follower count).

### How Your App Uses It
- Display connected Instagram business account details in the Accounts section
- Show profile information in the sidebar
- Retrieve account ID for making other API calls

### Screencast To Record (1-2 minutes)
1. **Sign in** to Social Media Manager
2. **Navigate to Settings → Accounts**
3. **Click "Connect Instagram Business Account"**
4. **Complete Instagram OAuth flow** (login, authorize permissions)
5. **Show the connected account** displaying:
   - Username
   - Profile picture
   - Bio/description
   - Follower count
6. **Navigate back to Dashboard** showing account is active
7. **Show in sidebar** that Instagram account appears in the accounts list

### Description To Write
```
"Social Media Manager uses instagram_business_basic to display basic 
Instagram business account information to users. When a user connects their 
Instagram business account, our app retrieves and displays their username, 
profile picture, biography, and follower count. This is essential for users 
to manage multiple accounts and verify which account is currently selected 
for publishing content."
```

### Test Checklist Before Recording
- [ ] Instagram business account connects successfully
- [ ] Account name displays correctly
- [ ] Profile picture loads
- [ ] Bio displays (if available)
- [ ] No error messages appear

---

## Permission 2: `instagram_basic`

### What This Permission Does
Allows your app to read basic information from Instagram user accounts (required for all other Instagram permissions).

### How Your App Uses It
- Retrieve user ID for authentication
- Access basic profile information
- Enable other Instagram permissions to work

### Screencast To Record (1-2 minutes)
1. **Show the login/auth flow**:
   - Click "Login with Instagram"
   - Show Instagram authorization screen
   - Complete OAuth
2. **Verify user is authenticated** (show user profile in app)
3. **Navigate to any page requiring Instagram access** (Analytics, Posts, DMs)
4. **Show data loading successfully** (proves instagram_basic enabled the flow)

### Description To Write
```
"instagram_basic is the foundation permission that enables all other 
Instagram functionality in Social Media Manager. It allows our app to 
authenticate users and access their basic profile information necessary 
for subsequent API calls."
```

### Test Checklist Before Recording
- [ ] Instagram OAuth login works
- [ ] User profile accessible
- [ ] Token stored and valid
- [ ] Other Instagram features load after login

---

## Permission 3: `instagram_manage_insights`

### What This Permission Does
Allows your app to read analytics/insights data (impressions, reach, engagement, follower growth).

### How Your App Uses It
- Display Instagram analytics in the Analytics dashboard
- Show metrics like impressions, reach, and engagement
- Filter data by date range
- Cache metrics with Redis for performance

### Screencast To Record (2-3 minutes)
**Most Important Permission - Show complete flow!**

1. **Login to app** with Instagram account connected
2. **Navigate to Analytics page** (side menu → Analytics)
3. **Show page loading** (may show loading spinner briefly)
4. **Display metrics for Instagram account**:
   - **Impressions** (number of times content was displayed)
   - **Reach** (unique users who saw content)
   - **Engagement rate** (interactions / reach)
   - **Follower growth** (if available)
5. **Show filters working**:
   - Click date picker
   - Select different date range (last 7 days, last 30 days, last 90 days)
   - Metrics update accordingly
6. **Switch between accounts** (if multiple connected):
   - Select different Instagram account from dropdown
   - Analytics update for that account
7. **Show data is real** (dates, numbers make sense)
8. **No error messages** should appear

### Description To Write
```
"Social Media Manager uses instagram_manage_insights to help users track 
and understand their Instagram performance. The Analytics dashboard displays 
key metrics including impressions (how many times content was shown), reach 
(how many unique users saw it), and engagement rates. Users can filter 
metrics by date range (7, 30, or 90 days) and compare performance across 
multiple Instagram business accounts. This data helps users optimize their 
content strategy by understanding what resonates with their audience."
```

### Test Checklist Before Recording
- [ ] Analytics page loads without error
- [ ] Impressions data displays (number > 0)
- [ ] Reach data displays (number > 0)
- [ ] Engagement rate calculates correctly
- [ ] Date filter dropdown works
- [ ] Metrics update when changing date range
- [ ] Multiple accounts show different metrics
- [ ] No "Unable to load analytics" error messages
- [ ] Data caches properly (second load is faster)

### API Endpoint to Test
```
GET /api/v1/analytics/instagram?accountId=<account-id>
```

---

## Permission 4: `instagram_manage_messages`

### What This Permission Does
Allows your app to read and send direct messages (DMs) to users.

### How Your App Uses It
- Display incoming DM conversations
- Show message threads
- Allow sending replies to messages
- Manage conversations across accounts

### Screencast To Record (2-3 minutes)

1. **Login to app** with Instagram account
2. **Navigate to DMs/Inbox** (side menu → Inbox → DMs tab)
3. **Show conversations list** displaying:
   - Sender username
   - Last message preview
   - Timestamp
   - Unread status (if available)
4. **Click on a conversation** to open message thread:
   - Show full conversation history
   - Incoming messages display correctly
   - User profile appears in thread
5. **Show message details**:
   - Sender name
   - Message text
   - Timestamp
   - Media attachments (if any)
6. **Send a reply**:
   - Click reply field
   - Type a message
   - Click Send button
   - Message appears in thread
   - Shows "Sent" status
7. **Refresh/reload** to confirm message persists

### Description To Write
```
"Social Media Manager's DM feature uses instagram_manage_messages to help 
users manage customer conversations directly from their dashboard. Users can 
view all incoming direct messages from Instagram users, read full conversation 
history, and send replies without leaving the app. This consolidates all 
messaging in one place, improving customer response times and engagement. 
Messages are synced in real-time, ensuring users never miss important 
customer inquiries."
```

### Test Checklist Before Recording
- [ ] DMs page loads without "permission required" error
- [ ] Conversations list displays
- [ ] Can click and open a conversation
- [ ] Message thread loads
- [ ] Sender information displays
- [ ] Can type and send reply
- [ ] Reply appears immediately in thread
- [ ] Refresh shows message still there (persisted)
- [ ] No error messages like "invalid appsecret_proof"

### Known Issue Fixed
- ✅ We fixed the `appsecret_proof` bug that was preventing DMs from loading
- ✅ The error "Invalid appsecret_proof provided in the API argument" is now resolved

### API Endpoint to Test
```
GET /api/v1/social/instagram/messages?accountId=<account-id>
POST /api/v1/social/instagram/messages/send
```

---

## Permission 5: `instagram_business_manage_messages`

### What This Permission Does
Same as `instagram_manage_messages` but for business accounts (recommended approach).

### How Your App Uses It
- Send messages from Instagram Business Accounts
- Manage business customer conversations
- Respond to customer inquiries

### Screencast To Record (1-2 minutes)
**Use same recording as Permission 4**, but ensure:
1. Connected account is an **Instagram Business Account** (not personal)
2. Show the account type/label
3. DMs are loading and messages can be sent

### Description To Write
```
"For users with Instagram Business Accounts, Social Media Manager uses 
instagram_business_manage_messages to enable professional messaging. 
Business accounts benefit from enhanced features like message statuses 
and business-specific analytics. The implementation is identical to 
instagram_manage_messages but specifically optimized for business workflows."
```

### Test Checklist Before Recording
- [ ] Connected account is a Business Account (verify in account settings)
- [ ] Can send business messages
- [ ] Messages appear with "Sent" status
- [ ] No errors specific to business accounts

---

## Permission 6: `content_publish`

### What This Permission Does
*(If needed)* Allows your app to publish content to Instagram.

### How Your App Uses It
- Publish posts, stories, reels to Instagram
- Schedule content for later
- Auto-publish when schedule time arrives

### Screencast To Record (2-3 minutes)
1. **Navigate to Create/Composer** (side menu → Create)
2. **Create a post**:
   - Select Instagram as platform
   - Write caption
   - Upload image (or select from library)
3. **Show preview** of how post will look
4. **Click "Publish Now"** or **"Schedule"**:
   - If publishing: show success message
   - If scheduling: show confirmation with date/time
5. **Navigate to Instagram** (browser or phone) to verify post is live
6. **Show post appears** in your Instagram feed

### Description To Write
```
"Social Media Manager enables users to publish content directly to Instagram 
from our dashboard. Users can create posts with captions and images, preview 
how they'll appear, and publish immediately or schedule for a future time. 
This eliminates the need to manually upload to Instagram, saving time for 
content creators and social media managers."
```

### Test Checklist Before Recording
- [ ] Can upload image to composer
- [ ] Can write caption
- [ ] Instagram platform is available in publisher
- [ ] Publish button works
- [ ] Success message appears
- [ ] Post appears on Instagram (within 1-2 minutes)
- [ ] Post has correct caption and image
- [ ] Scheduled posts show in queue

---

## Permission 7: `pages_messaging` (Human Agent)

### What This Permission Does
Allows your app to handle Facebook Messenger conversations.

### How Your App Uses It
- Manage Facebook Messenger conversations
- Send and receive Facebook messages
- Route to human agents if needed

### Screencast To Record (2-3 minutes)
1. **Connect Facebook Page** to app
2. **Navigate to Inbox → Messages** (show Facebook tab)
3. **Display Messenger conversations**
4. **Open a conversation**
5. **Show message history**
6. **Send a reply**
7. **Show message persists**

### Description To Write
```
"Social Media Manager integrates with Facebook Messenger to consolidate all 
customer conversations. Users can receive and respond to messages from 
Facebook Page visitors without leaving the dashboard. The Human Agent feature 
allows seamless handoff to team members or support staff when needed."
```

### Test Checklist Before Recording
- [ ] Facebook page is connected
- [ ] Messenger tab shows conversations
- [ ] Can open conversation thread
- [ ] Can send reply
- [ ] Message appears on Facebook

---

## Recording & Submission Requirements

### Before You Record
- [ ] Test each feature thoroughly (use checklist above)
- [ ] Ensure account has real data to show (conversations, analytics, posts)
- [ ] Use a clean, clear screen without personal information
- [ ] Have a stable internet connection
- [ ] Use high-quality screen recording (1080p or higher)

### Screen Recording Tools
**Recommended**:
- **Mac**: QuickTime Player (built-in)
- **Windows**: Windows 10+ Game Bar (Win+G) or ShareX (free)
- **Linux**: OBS Studio (free)
- **Online**: Loom, ScreenFlow, or Camtasia

### Recording Guidelines
- **Total time**: 2-3 minutes per permission (not too long, not too short)
- **Show real data**: Use actual Instagram account with real metrics/messages
- **Speak clearly**: Optional narration explaining what you're doing
- **No PII**: Don't show real customer names if sensitive
- **Quality**: 1080p, 30fps minimum
- **File format**: MP4, WebM, or MOV
- **File size**: < 100MB per video

### How to Submit
1. **Go to Facebook Developers** → Your App → App Review
2. **For each permission**, fill in:
   - [ ] Description of how permission is used (copy from above)
   - [ ] Upload screencast video
   - [ ] Check "I agree to comply with allowed usage"
3. **Click "Next"** after each permission
4. **Final review**: Double-check all required items are green ✅
5. **Submit for review**

---

## Submission Checklist

### Before Hitting "Submit"
- [ ] All 7 permissions have descriptions
- [ ] All permissions have screencast videos uploaded
- [ ] All "I agree to comply" boxes are checked
- [ ] No required fields are missing
- [ ] All required API tests show "Passed" ✅
- [ ] App uses latest Instagram Graph API version
- [ ] No hardcoded secrets in screenshots
- [ ] Videos show real, working features

### Expected Review Time
- **Standard Review**: 3-7 business days
- **With Issues**: May request videos again or clarification
- **Fast Track** (if you have business relationship with Meta): 1-2 days

---

## If Your Review Gets Rejected

**Common rejection reasons**:

1. **"We couldn't access the app"** 
   - Make sure app is public and accessible
   - Check if Instagram credentials are working
   - Verify test account is active

2. **"Feature didn't work in the video"**
   - Re-record with a working Instagram account
   - Test everything before recording
   - Show clear, successful interactions

3. **"Missing required API tests"**
   - Run our test endpoint: `/api/v1/test/instagram-review`
   - This validates all permissions are working
   - Include test results screenshot

4. **"Unclear how permission is used"**
   - Expand description (2-3 sentences minimum)
   - Show the feature working (not just form fields)
   - Explain the user benefit

**If rejected**: Fix the issue and resubmit. You can resubmit immediately.

---

## Testing Your App Before Recording

### Run the Instagram API Test Endpoint
```bash
# Get your app credentials
curl http://localhost:3000/api/v1/test/instagram-review \
  -H "Authorization: Bearer YOUR_TOKEN"
```

This tests:
- ✅ instagram_business_basic (account info)
- ✅ instagram_basic (authentication)
- ✅ instagram_manage_insights (analytics)
- ✅ instagram_manage_messages (DMs)
- ✅ instagram_business_manage_messages (business DMs)

All should return "PASSED" before submission.

---

## Permissions Summary Table

| Permission | Required? | Feature | Status |
|---|---|---|---|
| `instagram_business_basic` | ✅ | Account display | Ready |
| `instagram_basic` | ✅ | Authentication | Ready |
| `instagram_manage_insights` | ✅ | Analytics | Ready |
| `instagram_manage_messages` | ✅ | DMs | Ready |
| `instagram_business_manage_messages` | ✅ | Business DMs | Ready |
| `content_publish` | ✅ | Publishing | Ready |
| `pages_messaging` | ✅ | Facebook Messages | Ready |

---

**Last Updated**: April 8, 2026  
**Next Step**: Record screencasts and submit! 🚀
