# ⚡ Quick Start - Facebook App Review in 45 Minutes

**You're here because**: Instagram DMs show "permission required"  
**Good news**: This is normal! Here's exactly what to do.

---

## 🎯 The Goal

Get **Meta's approval** for 7 Instagram permissions so your app can:
- Publish posts ✅
- View analytics ✅
- Manage comments ✅
- **Send/read DMs** ⏳ (waiting for approval)

---

## ⏱️ Timeline

| Step | Task | Time | Status |
|------|------|------|--------|
| 1 | Request DM permission in Meta | 5 min | ⬜ Do this first |
| 2 | Test features | 10 min | ⬜ Use `/test/instagram-permissions` |
| 3 | Record videos (1-2 min each) | 20 min | ⬜ 6 videos total |
| 4 | Submit to Meta | 10 min | ⬜ Upload + descriptions |
| ⏳ | **Wait for approval** | **3-7 days** | ⏳ Will email you |
| 5 | Reconnect account | 2 min | ⬜ After approval |

**Total active time**: 45 minutes  
**Wait time**: 3-7 business days

---

## 📋 Step 1: Request Permission (5 min)

This is why DMs don't work yet.

### Go Here:
1. https://developers.facebook.com/
2. Click **My Apps** (top right)
3. Select your app
4. Left sidebar → **Review** → **App Review** → **Permissions and Features**

### Find & Click:
Look for: `instagram_business_manage_messages`  
Click: **"Get advanced access"**

### Fill Out Form:

**Question**: "How will this app use instagram_business_manage_messages?"

**Answer** (copy/paste):
```
Social Media Manager uses instagram_business_manage_messages to enable users to 
read and send direct messages from their Instagram business accounts directly in 
our dashboard. This allows social media managers to respond to customer inquiries 
without leaving our application, improving response times and engagement tracking.
```

### Check Box & Submit:
- ☑️ "I agree to comply with allowed usage"
- Click **"Submit for Review"**

**Result**: Wait 3-7 days for approval ⏳

---

## ✅ Step 2: Test Features (10 min)

Make sure everything works before recording.

### Go To:
```
http://localhost:3000/test/instagram-permissions
```

### Click:
**"Run Tests"** button (top right)

### Expected Results:
```
✅ Content Publishing    - Working
✅ Analytics & Insights  - Working
✅ Comment Management    - Working
⚠️ Direct Messages      - Review Required (until Meta approves)
```

**If you see errors**: Check `FACEBOOK_APP_REVIEW_TESTING.md` for troubleshooting

---

## 🎥 Step 3: Record Videos (20 min)

You need **6 short videos** (1-2 minutes each).

### What to Record:

**Video 1: Account Connection** (how instagram_business_basic works)
- Click "Connect Instagram"
- Go through auth
- Show account appears
- ⏱️ 1 minute

**Video 2: Analytics** (instagram_manage_insights)
- Go to Analytics page
- Show data (impressions, reach, etc.)
- Change date filters
- ⏱️ 2 minutes

**Video 3: Comments** (instagram_business_manage_comments)
- Show post with comments
- Click to view/reply
- ⏱️ 1 minute

**Video 4: Post Publishing** (instagram_business_content_publish)
- Go to Create
- Upload image
- Write caption
- Publish
- ⏱️ 1-2 minutes

**Video 5 & 6**: (instagram_basic + instagram_manage_messages)
- Covered in other videos above
- You can reuse relevant parts

### Recording Settings:
- **Quality**: 1080p minimum
- **Format**: MP4
- **Size**: Under 100MB
- **Audio**: Clear (optional narration helps)
- **Tool**: QuickTime (Mac), ShareX (Windows), OBS (Linux/Free)

**Tip**: Record once, reuse for multiple permissions!

---

## 📤 Step 4: Submit to Meta (10 min)

Go back to: **Meta Developers → App Review → Permissions and Features**

For **each of the 7 permissions**:

1. Click **"Get advanced access"** (if not done)
2. **Fill description**: See detailed descriptions in `FACEBOOK_APP_REVIEW_CHECKLIST.md`
3. **Upload video**: Your recorded screencast
4. **Check box**: "I agree to comply with allowed usage"
5. **Click "Next"**

After all 7:
- **Click "Submit for Review"**

---

## ⏳ Step 5: Wait (3-7 days)

Meta reviews submissions:
- **Usually**: 3-5 business days
- **Sometimes**: 1-2 days (fast!)
- **Occasionally**: Up to 7 days

**You'll get an email** when approved or if they have questions.

---

## ✨ Step 6: Reconnect Account (2 min)

After Meta approves:

1. Go to: `http://localhost:3000/dashboard/settings/accounts`
2. Click **"Disconnect"** on Instagram
3. Click **"Connect Instagram"**
4. Re-authorize
5. **Done!** 🎉

Now DMs will work fully.

---

## 📚 Need More Details?

We created 4 comprehensive guides:

### **FACEBOOK_APP_REVIEW_COMPLETE_GUIDE.md** ← Start here!
Master guide with all steps and context

### **FACEBOOK_APP_REVIEW_CHECKLIST.md**
Detailed guide for each permission with descriptions to copy/paste

### **FACEBOOK_APP_REVIEW_TESTING.md**
How to test features before recording

### **INSTAGRAM_DM_PERMISSION_REQUIRED.md**
Why DMs need approval and troubleshooting

---

## 🚨 Common Issues

### "Analytics shows no data"
→ Use account with actual posts/followers  
→ Try 90-day range instead of 7-day

### "Post won't publish"
→ Must use Business Account (not personal)  
→ Image must be < 8MB, JPG or PNG

### "Still see permission error"
→ Need Meta's approval (give it 3-7 days)  
→ After approval, reconnect account

### "Test page shows error"
→ Clear cookies and login again  
→ Check you're logged in with Instagram  
→ See `FACEBOOK_APP_REVIEW_TESTING.md` for full troubleshooting

---

## ✅ Before You Start

- [ ] Instagram Business Account connected
- [ ] Account has posts and followers
- [ ] Checked that analytics shows data
- [ ] Screen recording tool ready
- [ ] Read the 4 guides (or at least start with the main one)

---

## 🎬 Right Now

**Option A** (Recommended):
1. Request permission (Step 1) - do this NOW
2. While waiting for approval, prepare videos
3. When approved, submit videos

**Option B** (If DM permission already approved):
1. Test features (Step 2)
2. Record videos (Step 3)
3. Submit (Step 4)

---

## 📞 If Stuck

1. **Check guides**: `FACEBOOK_APP_REVIEW_TESTING.md` has troubleshooting
2. **Test endpoint**: `http://localhost:3000/api/v1/test/instagram-review`
3. **Browser console**: F12 → Console tab for error details
4. **Clear cookies**: Sometimes helps with auth issues

---

**You got this! 🚀 Start with Step 1 above.**
