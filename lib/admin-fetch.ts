export async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const r = await fetch(url, options)
  if (!r.ok) {
    const body = await r.json().catch(() => ({}))
    throw new Error(body.message ?? `HTTP ${r.status}`)
  }
  if (r.status === 204) return undefined as unknown as T
  return r.json()
}
