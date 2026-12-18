interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const store = new Map<string, CacheEntry<unknown>>();
const DEFAULT_TTL_MS = 30_000;

export async function getOrComputeCached<T>(
  key: string,
  compute: () => Promise<T>,
  options?: { ttlMs?: number; bypass?: boolean },
): Promise<T> {
  if (options?.bypass) {
    return compute();
  }
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expiresAt > now) {
    return hit.value as T;
  }
  const value = await compute();
  // Prevent unbounded growth in long-lived processes
  if (store.size > 500) {
    store.clear();
  }
  store.set(key, { value, expiresAt: now + (options?.ttlMs ?? DEFAULT_TTL_MS) });
  return value;
}

export function clearAnalyticsCache(): void {
  store.clear();
}
