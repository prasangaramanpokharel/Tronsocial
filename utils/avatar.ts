/**
 * Returns the avatar URL with fallback to default avatar image
 * Handles both direct Cloudinary URLs and API URLs
 */
export function getAvatarUrl(avatarUrl: string | null | undefined): string {
  if (!avatarUrl || !avatarUrl.trim()) {
    return "/images/default-avatar.svg"
  }

  // If it's already a valid HTTP URL, return it
  if (avatarUrl.startsWith('http://') || avatarUrl.startsWith('https://')) {
    return avatarUrl
  }

  // If it's a relative path to default avatar, return it
  if (avatarUrl.startsWith('/images/')) {
    return avatarUrl
  }

  // If it's an API URL, convert it (legacy support)
  if (avatarUrl.startsWith('/api/v1/')) {
    return avatarUrl
  }

  // Default fallback
  return "/images/default-avatar.svg"
}

/**
 * Returns user initials from name for avatar fallback
 */
export function getUserInitials(name: string | null | undefined): string {
  if (!name || !name.trim()) return "U"
  
  const words = name.trim().split(" ")
  if (words.length === 1) {
    return words[0].charAt(0).toUpperCase()
  }
  
  return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase()
}