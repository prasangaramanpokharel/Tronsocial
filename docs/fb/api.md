# Facebook Analytics API — Full Documentation

Base URL: `https://graph.facebook.com/v19.0`

All requests require `access_token` — use a **Page Access Token** (not User token) for page-level metrics.

---

## 1. Page Summary (Followers, Fans)

```
GET /{page_id}?fields=fan_count,followers_count,name,id&access_token={token}
```

**Response:**
```json
{
  "id": "123456789",
  "name": "Your Page",
  "fan_count": 11000,
  "followers_count": 11200
}
```

> `fan_count` = people who liked the page  
> `followers_count` = people following (always use this for "Followers" metric)

---

## 2. Page Insights (Reach, Impressions, Views)

```
GET /{page_id}/insights
  ?metric=page_impressions,page_impressions_unique,page_views_total,page_fan_adds,page_fan_removes
  &period=day
  &since={unix_timestamp}
  &until={unix_timestamp}
  &access_token={token}
```

### Key Metrics Reference

| Metric Name | What It Returns | Period Support |
|---|---|---|
| `page_impressions` | Total times any content was seen | day, week, days_28 |
| `page_impressions_unique` | Unique accounts that saw content (= Reach) | day, week, days_28 |
| `page_views_total` | Total page profile views | day, week, days_28 |
| `page_fan_adds` | New page likes per day | day |
| `page_fan_removes` | Unlikes per day | day |
| `page_engaged_users` | Unique users who engaged | day, week, days_28 |
| `page_post_engagements` | Total engagements on all posts | day, week, days_28 |
| `page_video_views` | Total video/reel views | day, week, days_28 |
| `page_video_views_unique` | Unique video/reel viewers | day, week, days_28 |

### Period Rules
- Use `period=day` with `since`/`until` for custom date ranges (7d, 30d, 90d)
- `days_28` is a rolling window — DO NOT use for custom ranges
- Max range per request: **93 days**

### Date Range Calculation
```
since = Math.floor(Date.now() / 1000) - (days * 86400)
until = Math.floor(Date.now() / 1000)
```

**Response:**
```json
{
  "data": [
    {
      "name": "page_impressions_unique",
      "period": "day",
      "values": [
        { "value": 842, "end_time": "2026-03-18T07:00:00+0000" },
        { "value": 1203, "end_time": "2026-03-19T07:00:00+0000" }
      ],
      "title": "Daily Reach"
    }
  ]
}
```

> To get total Reach for a range: **sum all `value` entries** in the `values` array.

---

## 3. Post Metrics (Likes, Comments, Shares, Reach per Post)

```
GET /{page_id}/posts
  ?fields=id,message,created_time,full_picture,permalink_url,
          likes.summary(true),comments.summary(true),shares,
          insights.metric(post_impressions,post_impressions_unique,post_engaged_users,post_video_views){values}
  &limit=100
  &since={unix_timestamp}
  &until={unix_timestamp}
  &access_token={token}
```

### Post-Level Insight Metrics

| Metric | What It Returns |
|---|---|
| `post_impressions` | Total times post was shown |
| `post_impressions_unique` | Unique accounts that saw post (= Post Reach) |
| `post_engaged_users` | Unique users who clicked/liked/commented |
| `post_reactions_like_total` | Like reactions only |
| `post_reactions_love_total` | Love reactions |
| `post_video_views` | Views for video/reel posts |
| `post_video_avg_time_watched` | Average watch time in ms |

**Response:**
```json
{
  "data": [
    {
      "id": "123456789_987654321",
      "message": "Post caption here",
      "created_time": "2026-03-21T13:44:00+0000",
      "full_picture": "https://...",
      "permalink_url": "https://facebook.com/...",
      "likes": { "data": [], "summary": { "total_count": 515 } },
      "comments": { "data": [], "summary": { "total_count": 12 } },
      "shares": { "count": 8 },
      "insights": {
        "data": [
          {
            "name": "post_impressions_unique",
            "values": [{ "value": 339 }]
          },
          {
            "name": "post_video_views",
            "values": [{ "value": 2800 }]
          }
        ]
      }
    }
  ],
  "paging": {
    "cursors": { "before": "xxx", "after": "yyy" },
    "next": "https://graph.facebook.com/..."
  }
}
```

> Always paginate using `paging.next` until it no longer exists.

---

## 4. Reels / Video Views

> ⚠️ Facebook merged Videos into Reels in early 2026. All video metrics now live under Reel endpoints.

```
GET /{page_id}/video_reels
  ?fields=id,title,description,created_time,
          video_insights.metric(blue_reels_play_count,post_video_views,
          post_impressions_unique,post_engaged_users){values}
  &limit=50
  &access_token={token}
```

**Key Reel Metrics:**

| Metric | What It Returns |
|---|---|
| `blue_reels_play_count` | Total reel plays (primary views metric) |
| `post_video_views` | Views counted at 3+ seconds |
| `post_video_view_time` | Total watch time in ms |
| `post_impressions_unique` | Unique reach for the reel |
| `post_engaged_users` | Unique engagements |

> For **Content Type Performance**, classify posts:
> - `type === "video"` → **Reel**  
> - `type === "photo"` → **Photo**  
> - `type === "link"` → **Link**  
> - `attachments.data[0].type === "album"` → **Multi Photo**

---

## 5. Follower Growth Over Time

```
GET /{page_id}/insights
  ?metric=page_fans
  &period=day
  &since={unix_timestamp}
  &until={unix_timestamp}
  &access_token={token}
```

> `page_fans` returns the **total cumulative fan count** at end of each day — use this to draw the follower growth chart.

**Response:**
```json
{
  "data": [
    {
      "name": "page_fans",
      "values": [
        { "value": 10850, "end_time": "2026-03-18T07:00:00+0000" },
        { "value": 10920, "end_time": "2026-03-19T07:00:00+0000" },
        { "value": 11000, "end_time": "2026-03-20T07:00:00+0000" }
      ]
    }
  ]
}
```

---

## 6. Engagement Rate Calculation

Facebook does not return engagement rate directly. Calculate it:

```
Engagement Rate = (likes + comments + shares) / followers_count × 100
```

For per-post engagement rate:
```
Post Engagement Rate = post_engaged_users / post_impressions_unique × 100
```

---

## 7. Aggregating Totals from Posts (Fallback for Summary Cards)

When the Page Insights API returns `0` for reach/impressions (permission issue or cold cache), **sum from posts** as fallback:

```js
const totals = posts.reduce((acc, post) => {
  acc.likes     += post.likes?.summary?.total_count ?? 0
  acc.comments  += post.comments?.summary?.total_count ?? 0
  acc.shares    += post.shares?.count ?? 0
  acc.reach     += getInsight(post, 'post_impressions_unique')
  acc.impressions += getInsight(post, 'post_impressions')
  return acc
}, { likes: 0, comments: 0, shares: 0, reach: 0, impressions: 0 })

function getInsight(post, metricName) {
  return post.insights?.data?.find(d => d.name === metricName)?.values?.[0]?.value ?? 0
}
```

---

## 8. Multi-Page Filtering (Per-Account Analytics)

When user selects a specific page from the dropdown, **scope all requests to that page's ID only**. Never aggregate across all pages unless `All Pages` is selected.

```
// Per-page request
GET /{selected_page_id}/insights?metric=...

// All pages — loop and sum
for (const page of connectedPages) {
  const data = await fetch(`/${page.id}/insights?metric=...`)
  aggregate(data)
}
```

---

## 9. Required Token Permissions

| Permission | Required For |
|---|---|
| `pages_read_engagement` | Likes, comments, shares on posts |
| `pages_read_user_content` | Reading posts |
| `pages_show_list` | Listing connected pages |
| `read_insights` | All page insight metrics |
| `pages_messaging` | DM/inbox access |
| `business_management` | Multi-page management |

> Always request a **long-lived Page Access Token** (60 days). Exchange via:
> ```
> GET /oauth/access_token
>   ?grant_type=fb_exchange_token
>   &client_id={app_id}
>   &client_secret={app_secret}
>   &fb_exchange_token={short_lived_token}
> ```

---

## 10. Common Errors & Fixes

| Error Code | Message | Fix |
|---|---|---|
| `#100` | Invalid parameter | Check metric name spelling and period combo |
| `#200` | Permission error | Re-auth with correct permissions |
| `#190` | Token expired | Refresh long-lived token |
| `#613` | Rate limit | Max 200 calls/hour per token — batch metrics in one request |
| `#10` | Permission denied | `read_insights` permission missing |

---

## 11. Recommended Request Strategy (Avoid Rate Limits)

Batch all metrics in a single call instead of separate requests:

```
GET /{page_id}/insights
  ?metric=page_impressions,page_impressions_unique,page_views_total,
          page_fan_adds,page_fan_removes,page_engaged_users,
          page_post_engagements,page_video_views
  &period=day
  &since={since}
  &until={until}
  &access_token={token}
```

This uses **1 API call** instead of 8 separate calls.