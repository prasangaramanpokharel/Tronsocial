/**
 * Get the application base URL dynamically
 * Works in both server and client contexts
 */
export function getBaseUrl(): string {
  // In browser, use window.location.origin
  if (typeof window !== 'undefined') {
    return window.location.origin
  }
  
  // In server context, use environment variable or infer from headers
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL
  }
  
  // Fallback for development (should never be used in production)
  if (process.env.NODE_ENV === 'development') {
    return 'http://localhost:3000'
  }
  
  // Production fallback - this should never happen with proper env setup
  throw new Error('NEXT_PUBLIC_APP_URL environment variable is required in production')
}

/**
 * Convert relative API path to absolute URL
 */
export function makeAbsoluteUrl(path: string): string {
  if (path.startsWith('http')) {
    return path // Already absolute
  }
  
  return `${getBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`
}