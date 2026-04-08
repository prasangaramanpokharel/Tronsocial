# Instagram Insights Permission Issue - Diagnostic Guide

**Status**: Analytics showing "Invalid OAuth access token"  
**Cause**: Your Instagram account is likely a **PERSONAL account**, not a **BUSINESS account**

---

## 🔴 The Problem

Instagram Insights (analytics data) **only work with Instagram Business Accounts**, not personal accounts.

When you try to access insights on a personal account, Instagram returns:
```
Invalid OAuth access token - Cannot parse access token
```

This is a confusing error - it's not actually about the token being invalid, it's that **the permission doesn't exist on your account type**.

---

## ✅ How To Fix This

### Option 1: Check Your Account Type (2 minutes)

We created a diagnostic endpoint that checks everything:

```bash
# Go to your app and check the diagnostic:
http://localhost:3000/api/v1/test/instagram-diagnostic
```

This will show you:
- ✅ Is your token valid?
- ✅ Is your account a Business Account or Personal Account?
- ✅ Can it access insights?
- ✅ Token expiration dates
- ✅ All permissions on your token

**Look for this section**:
```json
{
  "account_type": {
    "status": "WARNING",
    "type": "PERSONAL",
    "message": "Account is PERSONAL (must be BUSINESS for insights)"
  }
}
```

### Option 2: Convert Your Account to Business (5 minutes)

If it shows **PERSONAL**, you need to convert it:

**On Mobile (easiest)**:
1. Open Instagram app
2. Go to your profile → ⚙️ Settings
3. Scroll to **"How you use Instagram"**
4. Tap **"Switch to professional account"**
5. Choose **"Creator"** or **"Business"**
6. Follow the prompts

**On Desktop**:
1. Go to instagram.com
2. Click your profile picture → Settings
3. Click **"Account"**
4. Click **"Switch professional account"**
5. Choose account type: **"Creator"** or **"Business"**
6. Click **"Switch to professional account"**

**Important**: Choose the right type:
- **Creator**: For influencers, content creators
- **Business**: For businesses, brands, shops

After switching, **wait 5-10 minutes** for Instagram to update.

### Option 3: Reconnect Your Account (3 minutes)

Once you've converted to Business Account:

1. Go to: `http://localhost:3000/dashboard/settings/accounts`
2. Find your Instagram account
3. Click **"Disconnect"**
4. Click **"Connect Instagram Account"**
5. Login and authorize
6. **Done!**

Instagram will now properly grant insights permissions.

---

## 🧪 Verify It Works

1. **Visit the diagnostic**: `http://localhost:3000/api/v1/test/instagram-diagnostic`
2. Look for `"account_type": { "status": "OK" }` (not WARNING)
3. Look for `"insights_access": { "status": "OK" }`
4. Go back to: `http://localhost:3000/test/instagram-permissions`
5. Click **"Run Tests"**
6. **Analytics & Insights should now show ✅ Working**

---

## 🔍 What the Diagnostic Endpoint Checks

When you visit `http://localhost:3000/api/v1/test/instagram-diagnostic`, it shows:

| Check | What it verifies |
|-------|-----------------|
| **Token Valid** | Is your access token still valid? |
| **Account Type** | Personal or Business? |
| **Insights Access** | Can the API access insights? |
| **Token Details** | Expiration, permissions, scopes |
| **Permissions** | Which scopes are granted? |

---

## ❌ If It Still Doesn't Work

### Error: "Invalid parameter or endpoint not found" (Code 100)
→ Your account type is still Personal  
→ Complete the conversion steps above  
→ Wait 5-10 minutes for Instagram to update

### Error: "Permission denied" (Code 200)
→ Your account is Business but lacks insights permission  
→ Disconnect and reconnect your account  
→ Make sure you grant all requested permissions during authorization

### Error: "Invalid OAuth access token" (keeps appearing)
→ Token might be expired  
→ Disconnect and reconnect  
→ Make sure you're using the same account you're testing with

### Token Shows "is_valid": false
→ Token has expired  
→ **Fix**: Disconnect and reconnect your Instagram account  
→ This will generate a fresh token automatically

---

## 📋 Quick Checklist

- [ ] Visit diagnostic endpoint: `http://localhost:3000/api/v1/test/instagram-diagnostic`
- [ ] Check if account_type is "BUSINESS" (not "PERSONAL")
- [ ] If Personal: Convert account on Instagram (mobile or desktop)
- [ ] Wait 5-10 minutes for changes to take effect
- [ ] Disconnect and reconnect your Instagram account
- [ ] Run tests again: `http://localhost:3000/test/instagram-permissions`
- [ ] Verify Analytics now shows ✅ Working

---

## ℹ️ Why Instagram Requires This

Instagram has **different features for different account types**:

- **Personal Accounts**: Basic features only
- **Business/Creator Accounts**: Full API access including insights, messaging, posting

This is a Meta requirement for security and data access controls.

---

## 🎯 After This Is Fixed

Once your account is Business type and connected:
- ✅ Analytics will load all metrics
- ✅ You can see impressions, reach, engagement
- ✅ You can view follower growth trends
- ✅ Ready for Facebook App Review! 🚀

Then follow the guides:
- `FACEBOOK_APP_REVIEW_QUICKSTART.md` - 45-minute submission
- `FACEBOOK_APP_REVIEW_CHECKLIST.md` - Full details for each permission

---

**Next step**: Visit `http://localhost:3000/api/v1/test/instagram-diagnostic` and check your account type!
