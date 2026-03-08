import pool from "@/lib/db"

function createSupabaseLike() {
  return {
    from(table: string) {
      return {
        select(_columns: string, _opts?: { count?: string; head?: boolean }) {
          return pool
            .query(`SELECT COUNT(*) FROM "${table}"`)
            .then((result) => ({
              count: parseInt(result.rows[0].count, 10) as number | null,
              data: null,
              error: null,
            }))
            .catch((error) => ({ count: null, data: null, error }))
        },
      }
    },
  }
}

export async function createServerComponentClient() {
  return createSupabaseLike()
}

export async function createRouteHandlerClient() {
  return createSupabaseLike()
}
