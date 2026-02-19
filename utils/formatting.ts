import { format, formatDistance, formatRelative } from "date-fns"

/**
 * Format a date for display
 */
export function formatDate(date: Date | string, pattern: string = "MMM dd, yyyy"): string {
  const d = typeof date === "string" ? new Date(date) : date
  return format(d, pattern)
}

/**
 * Format a date as relative time (e.g., "2 hours ago")
 */
export function formatRelativeTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date
  return formatDistance(d, new Date(), { addSuffix: true })
}

/**
 * Format a date relative to now (e.g., "yesterday at 3:00 PM")
 */
export function formatRelativeDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date
  return formatRelative(d, new Date())
}

/**
 * Format a number with commas
 */
export function formatNumber(num: number): string {
  return new Intl.NumberFormat("en-US").format(num)
}

/**
 * Format a number as compact (e.g., 1.2K, 3.4M)
 */
export function formatCompactNumber(num: number): string {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    compactDisplay: "short",
  }).format(num)
}

/**
 * Format percentage
 */
export function formatPercentage(value: number, decimals: number = 1): string {
  return `${value.toFixed(decimals)}%`
}
