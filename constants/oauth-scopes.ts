/**
 * OAuth Scopes/Permissions Constants
 * Centralized definition of all Facebook and Instagram OAuth scopes
 * Only includes permissions that are validated to work with standard Facebook apps
 */

// Facebook OAuth Scopes
export const FACEBOOK_SCOPES = [
  'pages_show_list',
  'pages_read_engagement', 
  'pages_manage_posts',
  'pages_manage_metadata',
  'pages_read_user_content',
  'pages_manage_engagement',
  'read_insights',
  'pages_messaging',
  'business_management'
].join(',');

// Instagram OAuth Scopes (uses Facebook OAuth with Instagram permissions)
// Only includes permissions that work with standard Facebook apps
export const INSTAGRAM_SCOPES = [
  // Facebook Pages permissions (required for Instagram Business access)
  'pages_show_list',
  'pages_read_engagement',
  'pages_read_user_content', 
  'pages_manage_metadata',
  'pages_manage_posts',        // Required for Instagram content publishing
  'pages_messaging',
  'read_insights',             // Required for analytics
  
  // Instagram permissions (validated to work with standard apps)
  'instagram_basic',           // Basic Instagram Business account info
  'instagram_content_publish', // Instagram content publishing 
  'instagram_manage_comments', // Manage comments on Instagram posts
  'instagram_manage_insights', // Instagram analytics/insights
  'instagram_manage_messages', // Instagram direct messages
  
  // Business management
  'business_management'
].join(',');

// Combined scopes for comprehensive access
export const COMBINED_SOCIAL_SCOPES = [
  // Facebook Pages permissions
  'pages_show_list',
  'pages_read_engagement', 
  'pages_manage_posts',
  'pages_manage_metadata',
  'pages_read_user_content',
  'pages_manage_engagement',
  'read_insights',
  'pages_messaging',
  
  // Instagram permissions (only working ones)
  'instagram_basic',
  'instagram_content_publish',
  'instagram_manage_comments',
  'instagram_manage_insights', 
  'instagram_manage_messages',
  
  // Business management
  'business_management'
].join(',');

// Export individual permission arrays for flexibility
export const FACEBOOK_PERMISSIONS = [
  'pages_show_list',
  'pages_read_engagement', 
  'pages_manage_posts',
  'pages_manage_metadata',
  'pages_read_user_content',
  'pages_manage_engagement',
  'read_insights',
  'pages_messaging',
  'business_management'
];

export const INSTAGRAM_PERMISSIONS = [
  // Facebook Pages permissions (required for Instagram Business access)
  'pages_show_list',
  'pages_read_engagement',
  'pages_read_user_content', 
  'pages_manage_metadata',
  'pages_manage_posts',
  'pages_messaging',
  'read_insights',
  
  // Instagram permissions (only validated working ones)
  'instagram_basic',
  'instagram_content_publish',
  'instagram_manage_comments',
  'instagram_manage_insights',
  'instagram_manage_messages',
  
  'business_management'
];

// Working Instagram permissions for validation
export const WORKING_INSTAGRAM_PERMISSIONS = [
  'instagram_basic',
  'instagram_content_publish',
  'instagram_manage_comments',
  'instagram_manage_insights',
  'instagram_manage_messages'
];

// Critical permissions required for Facebook App Review (only working ones)
export const CRITICAL_APP_REVIEW_PERMISSIONS = [
  'instagram_content_publish',   // For Instagram content publishing
  'instagram_manage_insights',   // For Instagram analytics
  'instagram_manage_comments',   // For Instagram comment management
  'instagram_manage_messages',   // For Instagram DM management
  'pages_manage_metadata',       // For page management
  'pages_read_engagement',       // For engagement metrics
  'pages_messaging',             // For page messaging
  'pages_manage_posts',          // For posting to pages (includes Instagram)
  'read_insights'                // For analytics access
];