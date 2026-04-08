import { redisCache } from "@/lib/upstash/upstash"
import type { AnalyticsData } from "@/types/social"

/**
 * Metrics Cache Layer
 * 
 * Caches analytics responses by account and time range.
 * Reduces API calls to external platforms (Facebook, Instagram, TikTok, YouTube).
 * 
 * Cache Key Format: `metrics:[accountId]:[timeRange]`
 * TTL Strategy:
 * - 5 minutes (300s): For frequently accessed ranges (1d, 7d)
 * - 10 minutes (600s): For medium ranges (14d, 28d, 30d)
 * - 15 minutes (900s): For long ranges (90d)
 */

const CACHE_TTL = {
  SHORT: 300,    // 5 minutes: 1d, 7d
  MEDIUM: 600,   // 10 minutes: 14d, 28d, 30d
  LONG: 900,     // 15 minutes: 90d
}

function getTTLForRange(timeRange: string): number {
  switch (timeRange) {
    case "1d":
    case "7d":
      return CACHE_TTL.SHORT
    case "14d":
    case "28d":
    case "30d":
      return CACHE_TTL.MEDIUM
    case "90d":
      return CACHE_TTL.LONG
    default:
      return CACHE_TTL.MEDIUM
  }
}

function getCacheKey(accountId: string, timeRange: string, platform?: string): string {
  if (platform) {
    return `metrics:${accountId}:${timeRange}:${platform}`
  }
  return `metrics:${accountId}:${timeRange}`
}

export class MetricsCache {
  /**
   * Get cached analytics data
   */
  static async get(
    accountId: string,
    timeRange: string,
    platform?: string
  ): Promise<AnalyticsData | null> {
    const key = getCacheKey(accountId, timeRange, platform)
    return redisCache.get<AnalyticsData>(key)
  }

  /**
   * Set cached analytics data
   */
  static async set(
    accountId: string,
    timeRange: string,
    data: AnalyticsData,
    platform?: string
  ): Promise<void> {
    const key = getCacheKey(accountId, timeRange, platform)
    const ttl = getTTLForRange(timeRange)
    await redisCache.set(key, data, ttl)
  }

  /**
   * Get or fetch analytics data (with automatic caching)
   */
  static async getOrFetch(
    accountId: string,
    timeRange: string,
    fetchFn: () => Promise<AnalyticsData>,
    platform?: string
  ): Promise<AnalyticsData> {
    const key = getCacheKey(accountId, timeRange, platform)
    const ttl = getTTLForRange(timeRange)

    return redisCache.cache(key, ttl, fetchFn)
  }

  /**
   * Invalidate cache for specific account
   * Called after syncing metrics or publishing posts
   */
  static async invalidateAccount(accountId: string): Promise<void> {
    const timeRanges = ["1d", "7d", "14d", "28d", "30d", "90d"]
    const platforms = ["facebook", "instagram", "tiktok", "youtube", undefined]

    const deletePromises = []
    for (const range of timeRanges) {
      for (const platform of platforms) {
        const key = getCacheKey(accountId, range, platform)
        deletePromises.push(redisCache.delete(key))
      }
    }

    await Promise.all(deletePromises)
  }

  /**
   * Invalidate cache for all accounts
   * Called during global sync or maintenance
   */
  static async invalidateAll(): Promise<void> {
    // Note: Redis doesn't have pattern-based deletion, so this is a simple approach
    // In production, consider using Redis SCAN with pattern matching
    // For now, invalidation happens automatically after TTL expires
  }

  /**
   * Get cache stats (for monitoring)
   */
  static getCacheKeyFormat(): string {
    return "metrics:[accountId]:[timeRange]:[platform?]"
  }

  static getTTLInfo(): Record<string, number> {
    return CACHE_TTL
  }
}

export default MetricsCache
