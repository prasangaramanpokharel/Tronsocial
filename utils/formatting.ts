import { format, formatDistance, formatRelative } from "date-fns"

export function formatDate(date: Date | string, pattern: string = "MMM dd, yyyy"): string {
  const d = typeof date === "string" ? new Date(date) : date
  return format(d, pattern)
}

export function formatRelativeTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date
  return formatDistance(d, new Date(), { addSuffix: true })
}

export function formatRelativeDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date
  return formatRelative(d, new Date())
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat("en-US").format(num)
}

export function formatCompactNumber(num: number): string {
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    compactDisplay: "short",
  }).format(num)
}

export function formatPercentage(value: number, decimals: number = 1): string {
  return `${value.toFixed(decimals)}%`
}
