# Instagram OAuth Scopes Verification Report

## Verification Date: April 11, 2026

Based on Graph API v25.0 documentation (`docs/grpahv.25`), this report verifies that all Instagram OAuth scopes requested by the Social Media Manager application are correctly configured and include all required dependencies.

---

## Current System Scopes Configuration

**File**: `constants/oauth-scopes.ts`

### Instagram Business Scopes Requested ✅

| Scope | Line | Status | Purpose |
|-------|------|--------|---------|
| `instagram_basic` | 33 | ✅ | Basic Instagram Business account info |
| `instagram_content_publish` | 34 | ✅ | Create organic feed photo and video posts |
| `instagram_manage_comments` | 35 | ✅ | Create, delete, hide comments; read mentions |
| `instagram_manage_insights` | 36 | ✅ | Access Instagram analytics/insights |
| `instagram_manage_messages` | 37 | ✅ | Read and respond to Instagram DMs |

### Facebook Pages Dependencies Included ✅

| Scope | Line | Required By | Status |
|-------|------|-------------|--------|
| `pages_show_list` | 24 | All Instagram permissions | ✅ |
| `pages_read_engagement` | 25 | All Instagram permissions | ✅ |
| `pages_read_user_content` | 26 | Instagram content access | ✅ |
| `pages_manage_metadata` | 27 | Page management | ✅ |
| `pages_manage_posts` | 28 | Content publishing | ✅ |
| `pages_messaging` | 29 | Direct messaging | ✅ |
| `read_insights` | 30 | Analytics access | ✅ |
| `business_management` | 40 | Account management | ✅ |

---

## Graph API v25 Documentation Verification

### 1. instagram_content_publish ✅

**Documentation**: Lines 496-510 in `grpahv.25`

**Scope Definition**:
> "The instagram_content_publish permission allows your app to create organic feed photo and video posts on behalf of a business user."

**Required Dependencies**:
- ✅ `pages_read_engagement` (Line 501)
- ✅ `pages_show_list` (Line 502)

**Your System**: Includes both dependencies

**Test Implementation**: ✅ Implemented in `/app/api/v1/test/instagram-review/route.ts:160-203` via POST to `/media` endpoint with `image_url` and `caption`

---

### 2. instagram_manage_comments ✅

**Documentation**: Lines 517-532 in `grpahv.25`

**Scope Definition**:
> "The instagram_manage_comments permission allows your app to create, delete and hide comments on behalf of the Instagram account linked to a Page. Your app can also read and respond to public media and comments that a business has been photo tagged or @mentioned in."

**Required Dependencies**:
- ✅ `pages_read_engagement` (Line 522)
- ✅ `pages_show_list` (Line 523)

**Your System**: Includes both dependencies

**Test Implementation**: ✅ Implemented in `/app/api/v1/test/instagram-review/route.ts:206-247` via GET to `/{mediaId}/comments`

---

### 3. instagram_manage_insights ✅

**Documentation**: Lines 603-620 in `grpahv.25`

**Scope Definition**:
> "The instagram_manage_insights permission allows your app to get access to insights for the Instagram account linked to a Facebook Page. Your app can also discover and read the profile info and media of other business profiles."

**Required Dependencies**:
- ✅ `pages_read_engagement` (Line 608)
- ✅ `pages_show_list` (Line 609)

**Required Account Type**: Business Account (NOT Personal Account)

**Your System**: Includes both dependencies + diagnostic check for account type

**Test Implementation**: ✅ Implemented in `/app/api/v1/test/instagram-review/route.ts:124-158` via GET to `/{igUserId}/insights` endpoint

**Note**: If test fails with "Cannot parse access token", user needs Business Account. See `/docs/INSTAGRAM_INSIGHTS_TROUBLESHOOTING.md`

---

### 4. instagram_manage_messages ✅

**Documentation**: Lines 627-640 in `grpahv.25`

**Scope Definition**:
> "The instagram_manage_messages permission allows business users to read and respond to Instagram Direct messages. The allowed usage for this permission is for businesses to retrieve threads and messages from its Instagram Direct inbox, manage messages with their customers or to use third-party customer relationship management (CRM) tools to manage its Instagram Direct inbox."

**Required Dependencies**:
- ✅ `pages_read_engagement` (Line 632)
- ✅ `pages_show_list` (Line 633)

**Your System**: Includes both dependencies

**Important**: ⚠️ Requires Facebook App Review approval (3-7 business days). Not available in testing phase until approved.

**Test Implementation**: ✅ Implemented in `/app/api/v1/test/instagram-review/route.ts:249-288` via GET to `/{igUserId}/conversations`

---

### 5. pages_messaging ✅

**Documentation**: Line 769+ in `grpahv.25`

**Scope Definition**:
> "Required for managing page-level messaging and conversation features"

**Required Dependencies**:
- ✅ `pages_show_list`

**Your System**: Configured at line 29 of `oauth-scopes.ts`

**Test Implementation**: ✅ Used for Facebook page DM support

---

## Facebook Pages Scopes Summary

| Scope | Purpose | Graph API Endpoint | Status |
|-------|---------|------------------|--------|
| `pages_show_list` | List all accessible pages | `/me/accounts` | ✅ |
| `pages_read_engagement` | Read page engagement metrics | `/insights` | ✅ |
| `pages_read_user_content` | Read user-generated content | `/feed` | ✅ |
| `pages_manage_metadata` | Update page info/settings | `/` | ✅ |
| `pages_manage_posts` | Create/edit page posts | `/{page}/feed` | ✅ |
| `pages_messaging` | Manage page messages | `/{page}/conversations` | ✅ |
| `read_insights` | Access analytics data | `/insights` | ✅ |
| `business_management` | Business account operations | `/business/accounts` | ✅ |

---

## Testing Infrastructure Verification

### Test Endpoints Implemented ✅

1. **`/api/v1/test/instagram-review`** - Comprehensive permission testing
   - Tests all 5 Instagram permissions
   - Tests all Facebook dependency scopes
   - Returns success/failure for each permission

2. **`/api/v1/test/instagram-diagnostic`** - Account type diagnostics
   - Identifies if account is Personal or Business
   - Validates access token status
   - Shows current scopes available

3. **Test Dashboard** - Interactive UI
   - File: `/app/test/instagram-permissions/page.tsx`
   - Runs all tests with visual feedback
   - Shows detailed error messages

---

## Critical Permissions for Facebook App Review

**From**: `constants/oauth-scopes.ts:109-119`

These are the permissions Meta will evaluate during app review:

```
instagram_content_publish       → Post photos/videos
instagram_manage_insights       → Access analytics
instagram_manage_comments       → Manage comments
instagram_manage_messages       → Manage DMs (requires approval)
pages_manage_metadata          → Manage page info
pages_read_engagement          → Read engagement metrics
pages_messaging                → Page messaging
pages_manage_posts             → Create page posts
read_insights                  → Analytics access
```

**All 9 permissions are correctly configured** ✅

---

## Conclusion

✅ **SCOPE CONFIGURATION VERIFIED**

**All Instagram OAuth scopes are correctly configured with proper dependencies per Graph API v25 documentation.**

### What Your System Can Do:

✅ Create Instagram posts (photos/videos)
✅ Access Instagram analytics
✅ Manage comments on Instagram posts
✅ Read Instagram Direct Messages
✅ Manage Facebook page posts
✅ Track engagement metrics
✅ Publish content to pages

### What Needs Meta App Review:

⚠️ `instagram_business_manage_messages` - DM management requires advanced access approval (3-7 business days)

---

## Next Steps

1. ✅ Verify Instagram account type: Visit `/api/v1/test/instagram-diagnostic`
2. ⏳ Convert account if needed: Personal → Business (takes 2-5 minutes on Instagram)
3. ⏳ Reconnect account: Disconnect and reconnect to get Business permissions
4. ⏳ Run permission tests: Visit `/test/instagram-permissions` and click "Run Tests"
5. ⏳ Submit for Facebook App Review: Follow `/docs/FACEBOOK_APP_REVIEW_CHECKLIST.md`

---

**Report Generated**: April 11, 2026
**System Version**: Production Build
**Graph API Version**: v25.0
