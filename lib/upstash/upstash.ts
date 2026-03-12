import { Redis } from "@upstash/redis"

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
})

class RedisCache {
  async get<T>(key: string): Promise<T | null> {
    return redis.get<T>(key)
  }

  async set<T>(key: string, value: T, ttl: number): Promise<void> {
    await redis.set(key, value, { ex: ttl })
  }

  async delete(key: string): Promise<void> {
    await redis.del(key)
  }

  async cache<T>(key: string, ttl: number, callback: () => Promise<T>): Promise<T> {
    const cached = await this.get<T>(key)
    if (cached !== null) return cached
    const result = await callback()
    await this.set(key, result, ttl)
    return result
  }
}

export const redisCache = new RedisCache()
