/**
 * Returns the avatar URL with fallback to default avatar image
 */
export function getAvatarUrl(avatarUrl: string | null | undefined): string {
  if (avatarUrl && avatarUrl.trim()) {
    return avatarUrl
  }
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