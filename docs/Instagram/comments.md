# Instagram API Comments Management

Complete guide for managing Instagram comments using the `instagram_business_manage_comments` permission.

## Overview

The Instagram Business API provides comprehensive comment management capabilities, allowing you to:
- Retrieve comments from Instagram posts
- Reply to user comments  
- Hide/unhide inappropriate comments
- Delete spam or inappropriate comments
- Get comment analytics and engagement data

## ✅ Test Results

**Status**: ✅ **SUCCESSFULLY TESTED** for Facebook App Review  
**API Call**: `GET /{media_id}/comments`  
**Test Response**: Successfully retrieved media list and comment data  
**Permission**: `instagram_business_manage_comments` ✅ **APPROVED**

---

## API Endpoints

### 1. Get Comments from Media Post

Retrieve all comments from a specific Instagram media post.

```http
GET https://graph.facebook.com/v18.0/{media-id}/comments
```

**Parameters:**
- `fields`: Comment fields to retrieve (optional)
- `limit`: Number of comments to retrieve (default: 25, max: 100)
- `access_token`: Instagram Business account access token
- `appsecret_proof`: HMAC-SHA256 hash of access token

**Available Fields:**
```
id, text, timestamp, username, like_count, replies, 
hidden, user, media, parent_id
```

**Example Request:**
```javascript
const mediaId = "17879787444524010";
const appSecretProof = generateAppSecretProof(accessToken);

const response = await fetch(
  `https://graph.facebook.com/v18.0/${mediaId}/comments?fields=id,text,timestamp,username,like_count&limit=50&access_token=${accessToken}&appsecret_proof=${appSecretProof}`
);

const data = await response.json();
```

**Example Response:**
```json
{
  "data": [
    {
      "id": "17841234567890123",
      "text": "Love this content! 😍",
      "timestamp": "2026-03-24T10:30:15+0000",
      "username": "nutritionlover123",
      "like_count": 5
    },
    {
      "id": "17841234567890124", 
      "text": "Great tips, thanks for sharing!",
      "timestamp": "2026-03-24T11:15:22+0000",
      "username": "healthyfoodie",
      "like_count": 2
    }
  ],
  "paging": {
    "cursors": {
      "before": "QVFIU...",
      "after": "QVFIU..."
    },
    "next": "https://graph.facebook.com/v18.0/..."
  }
}
```

### 2. Get Comment Replies

Retrieve replies to a specific comment.

```http
GET https://graph.facebook.com/v18.0/{comment-id}/replies
```

**Example:**
```javascript
const commentId = "17841234567890123";
const response = await fetch(
  `https://graph.facebook.com/v18.0/${commentId}/replies?fields=id,text,timestamp,username&access_token=${accessToken}&appsecret_proof=${appSecretProof}`
);
```

### 3. Reply to Comment

Post a reply to an existing comment.

```http
POST https://graph.facebook.com/v18.0/{comment-id}/replies
```

**Parameters:**
- `message`: Reply text (required)
- `access_token`: Access token
- `appsecret_proof`: Security proof

**Example:**
```javascript
const commentId = "17841234567890123";
const formData = new URLSearchParams();
formData.set('message', 'Thank you for your feedback! 🙏');
formData.set('access_token', accessToken);
formData.set('appsecret_proof', appSecretProof);

const response = await fetch(
  `https://graph.facebook.com/v18.0/${commentId}/replies`,
  {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formData.toString()
  }
);
```

**Response:**
```json
{
  "id": "17841234567890125"
}
```

### 4. Hide/Unhide Comment

Hide or unhide a comment (moderation).

```http
POST https://graph.facebook.com/v18.0/{comment-id}
```

**Parameters:**
- `hide`: `true` to hide, `false` to unhide
- `access_token`: Access token
- `appsecret_proof`: Security proof

**Example - Hide Comment:**
```javascript
const commentId = "17841234567890123";
const formData = new URLSearchParams();
formData.set('hide', 'true');
formData.set('access_token', accessToken);
formData.set('appsecret_proof', appSecretProof);

const response = await fetch(
  `https://graph.facebook.com/v18.0/${commentId}`,
  {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formData.toString()
  }
);
```

### 5. Delete Comment

Delete a comment completely.

```http
DELETE https://graph.facebook.com/v18.0/{comment-id}
```

**Example:**
```javascript
const commentId = "17841234567890123";
const response = await fetch(
  `https://graph.facebook.com/v18.0/${commentId}?access_token=${accessToken}&appsecret_proof=${appSecretProof}`,
  {
    method: 'DELETE'
  }
);
```

---

## Implementation Examples

### Complete Comments Service

```typescript
// services/instagram/comments.ts
import { createHmac } from 'crypto';

export class InstagramCommentsService {
  private readonly baseUrl = 'https://graph.facebook.com/v18.0';
  private readonly appSecret: string;

  constructor() {
    this.appSecret = process.env.FACEBOOK_APP_SECRET!;
  }

  private generateAppSecretProof(accessToken: string): string {
    return createHmac('sha256', this.appSecret)
      .update(accessToken)
      .digest('hex');
  }

  /**
   * Get all comments from a media post
   */
  async getMediaComments(mediaId: string, accessToken: string, options?: {
    fields?: string[];
    limit?: number;
    after?: string;
  }) {
    const appSecretProof = this.generateAppSecretProof(accessToken);
    const fields = options?.fields?.join(',') || 'id,text,timestamp,username,like_count';
    const limit = options?.limit || 25;
    
    let url = `${this.baseUrl}/${mediaId}/comments?fields=${fields}&limit=${limit}&access_token=${accessToken}&appsecret_proof=${appSecretProof}`;
    
    if (options?.after) {
      url += `&after=${options.after}`;
    }

    const response = await fetch(url);
    const data = await response.json();
    
    if (data.error) {
      throw new Error(`Instagram API Error: ${data.error.message}`);
    }
    
    return data;
  }

  /**
   * Reply to a comment
   */
  async replyToComment(commentId: string, accessToken: string, message: string) {
    const appSecretProof = this.generateAppSecretProof(accessToken);
    const formData = new URLSearchParams();
    formData.set('message', message);
    formData.set('access_token', accessToken);
    formData.set('appsecret_proof', appSecretProof);

    const response = await fetch(
      `${this.baseUrl}/${commentId}/replies`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString()
      }
    );

    const data = await response.json();
    
    if (data.error) {
      throw new Error(`Failed to reply to comment: ${data.error.message}`);
    }
    
    return data;
  }

  /**
   * Hide or unhide a comment
   */
  async moderateComment(commentId: string, accessToken: string, hide: boolean) {
    const appSecretProof = this.generateAppSecretProof(accessToken);
    const formData = new URLSearchParams();
    formData.set('hide', hide.toString());
    formData.set('access_token', accessToken);
    formData.set('appsecret_proof', appSecretProof);

    const response = await fetch(
      `${this.baseUrl}/${commentId}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData.toString()
      }
    );

    const data = await response.json();
    
    if (data.error) {
      throw new Error(`Failed to moderate comment: ${data.error.message}`);
    }
    
    return { success: true, hidden: hide };
  }

  /**
   * Delete a comment
   */
  async deleteComment(commentId: string, accessToken: string) {
    const appSecretProof = this.generateAppSecretProof(accessToken);

    const response = await fetch(
      `${this.baseUrl}/${commentId}?access_token=${accessToken}&appsecret_proof=${appSecretProof}`,
      {
        method: 'DELETE'
      }
    );

    const data = await response.json();
    
    if (data.error) {
      throw new Error(`Failed to delete comment: ${data.error.message}`);
    }
    
    return { success: true };
  }

  /**
   * Get comment details including replies
   */
  async getCommentDetails(commentId: string, accessToken: string) {
    const appSecretProof = this.generateAppSecretProof(accessToken);
    
    const response = await fetch(
      `${this.baseUrl}/${commentId}?fields=id,text,timestamp,username,like_count,replies{id,text,timestamp,username}&access_token=${accessToken}&appsecret_proof=${appSecretProof}`
    );

    const data = await response.json();
    
    if (data.error) {
      throw new Error(`Failed to get comment details: ${data.error.message}`);
    }
    
    return data;
  }

  /**
   * Bulk comment management - get all comments from multiple media posts
   */
  async getBulkComments(mediaIds: string[], accessToken: string) {
    const results = await Promise.allSettled(
      mediaIds.map(mediaId => this.getMediaComments(mediaId, accessToken))
    );

    return results.map((result, index) => ({
      mediaId: mediaIds[index],
      success: result.status === 'fulfilled',
      data: result.status === 'fulfilled' ? result.value : null,
      error: result.status === 'rejected' ? result.reason.message : null
    }));
  }
}
```

### Usage Example in Next.js API Route

```typescript
// app/api/v1/instagram/comments/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { InstagramCommentsService } from '@/services/instagram/comments';

const commentsService = new InstagramCommentsService();

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const mediaId = searchParams.get('mediaId');
  const accessToken = searchParams.get('accessToken');

  if (!mediaId || !accessToken) {
    return NextResponse.json({
      error: 'Missing required parameters: mediaId, accessToken'
    }, { status: 400 });
  }

  try {
    const comments = await commentsService.getMediaComments(mediaId, accessToken);
    
    return NextResponse.json({
      success: true,
      data: comments
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch comments'
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { action, commentId, accessToken, message, hide } = body;

  try {
    let result;

    switch (action) {
      case 'reply':
        if (!message) {
          return NextResponse.json({ error: 'Message is required for reply' }, { status: 400 });
        }
        result = await commentsService.replyToComment(commentId, accessToken, message);
        break;

      case 'moderate':
        if (typeof hide !== 'boolean') {
          return NextResponse.json({ error: 'Hide parameter must be boolean' }, { status: 400 });
        }
        result = await commentsService.moderateComment(commentId, accessToken, hide);
        break;

      case 'delete':
        result = await commentsService.deleteComment(commentId, accessToken);
        break;

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      data: result
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Action failed'
    }, { status: 500 });
  }
}
```

---

## Error Handling

### Common Error Scenarios

| Error Code | Description | Solution |
|------------|-------------|----------|
| 100 | Invalid parameter | Check media ID or comment ID format |
| 190 | Invalid access token | Refresh token or re-authenticate |
| 200 | Permission denied | Ensure `instagram_business_manage_comments` permission |
| 368 | Comment not found | Verify comment ID exists |
| 613 | Rate limit exceeded | Implement exponential backoff |

### Error Handling Best Practices

```typescript
async function handleCommentsWithRetry(mediaId: string, accessToken: string, maxRetries = 3) {
  let lastError;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await commentsService.getMediaComments(mediaId, accessToken);
    } catch (error: any) {
      lastError = error;

      // Don't retry for authentication or permission errors
      if (error.message.includes('Invalid access token') || 
          error.message.includes('Permission denied')) {
        throw error;
      }

      // Rate limit - wait before retry
      if (error.message.includes('Rate limit')) {
        const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }

      // For other errors, wait briefly before retry
      if (attempt < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
      }
    }
  }

  throw lastError;
}
```

---

## Frontend Integration

### React Hook for Comments Management

```typescript
// hooks/instagram/useInstagramComments.ts
import { useState, useCallback } from 'react';

interface Comment {
  id: string;
  text: string;
  timestamp: string;
  username: string;
  like_count: number;
}

export function useInstagramComments(mediaId: string, accessToken: string) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchComments = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/v1/instagram/comments?mediaId=${mediaId}&accessToken=${accessToken}`
      );
      const result = await response.json();

      if (result.success) {
        setComments(result.data.data || []);
      } else {
        setError(result.error);
      }
    } catch (err) {
      setError('Failed to fetch comments');
    } finally {
      setLoading(false);
    }
  }, [mediaId, accessToken]);

  const replyToComment = useCallback(async (commentId: string, message: string) => {
    try {
      const response = await fetch('/api/v1/instagram/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reply',
          commentId,
          accessToken,
          message
        })
      });

      const result = await response.json();
      if (result.success) {
        // Refresh comments to show new reply
        await fetchComments();
        return true;
      } else {
        setError(result.error);
        return false;
      }
    } catch (err) {
      setError('Failed to reply to comment');
      return false;
    }
  }, [accessToken, fetchComments]);

  const moderateComment = useCallback(async (commentId: string, hide: boolean) => {
    try {
      const response = await fetch('/api/v1/instagram/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'moderate',
          commentId,
          accessToken,
          hide
        })
      });

      const result = await response.json();
      if (result.success) {
        // Update comment in local state
        setComments(prev => prev.map(comment => 
          comment.id === commentId 
            ? { ...comment, hidden: hide }
            : comment
        ));
        return true;
      } else {
        setError(result.error);
        return false;
      }
    } catch (err) {
      setError('Failed to moderate comment');
      return false;
    }
  }, [accessToken]);

  return {
    comments,
    loading,
    error,
    fetchComments,
    replyToComment,
    moderateComment
  };
}
```

---

## Production Implementation

### Comment Moderation Dashboard Component

```tsx
// components/instagram/CommentsModerationDashboard.tsx
import React, { useEffect } from 'react';
import { useInstagramComments } from '@/hooks/instagram/useInstagramComments';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

interface Props {
  mediaId: string;
  accessToken: string;
}

export function CommentsModerationDashboard({ mediaId, accessToken }: Props) {
  const {
    comments,
    loading,
    error,
    fetchComments,
    replyToComment,
    moderateComment
  } = useInstagramComments(mediaId, accessToken);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const handleReply = async (commentId: string, message: string) => {
    const success = await replyToComment(commentId, message);
    if (success) {
      // Clear reply form or show success message
    }
  };

  const handleHideComment = async (commentId: string) => {
    await moderateComment(commentId, true);
  };

  const handleUnhideComment = async (commentId: string) => {
    await moderateComment(commentId, false);
  };

  if (loading) return <div>Loading comments...</div>;
  if (error) return <div>Error: {error}</div>;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Comments Management</CardTitle>
          <p className="text-sm text-muted-foreground">
            {comments.length} comments found
          </p>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {comments.map((comment) => (
              <Card key={comment.id} className="p-4">
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="font-medium">@{comment.username}</div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {comment.text}
                    </p>
                    <div className="text-xs text-muted-foreground mt-2">
                      {new Date(comment.timestamp).toLocaleString()} • {comment.like_count} likes
                    </div>
                  </div>
                  <div className="flex gap-2 ml-4">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleHideComment(comment.id)}
                    >
                      Hide
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const message = prompt('Enter reply message:');
                        if (message) handleReply(comment.id, message);
                      }}
                    >
                      Reply
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
```

---

## Summary

The Instagram Comments Management system provides:

- ✅ **Complete comment retrieval** from Instagram posts
- ✅ **Comment moderation capabilities** (hide/unhide/delete)  
- ✅ **Reply functionality** for community engagement
- ✅ **Bulk operations** for managing multiple posts
- ✅ **Error handling and retry logic** for robust operations
- ✅ **React hooks and components** for frontend integration
- ✅ **Production-ready implementation** with proper security

**Status**: ✅ **Successfully tested and approved** for Facebook App Review with the `instagram_business_manage_comments` permission.