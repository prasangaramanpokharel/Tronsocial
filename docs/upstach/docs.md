UPSTASH_REDIS_REST_URL=https://mint-bear-68199.upstash.io
UPSTASH_REDIS_REST_TOKEN="gQAAAAAAAQpnAAIncDIzNDA2MWJkOWUxZmY0MDdlOGNkMzYzMTFhY2E0N2I0MXAyNjgxOTk"


code:
import { Redis } from "@upstash/redis"

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN
})

export default redis



import { Redis } from '@upstash/redis'
const redis = Redis.fromEnv()

await redis.set("foo", "bar");
await redis.get("foo");