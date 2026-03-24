// Simple in-memory cache for API GET responses.
// Eliminates redundant network round-trips when navigating between pages.

const store = new Map<string, { data: any; ts: number }>();
const TTL = 2 * 60 * 1000; // 2 minutes

export const apiCache = {
  get<T>(key: string): T | null {
    const entry = store.get(key);
    return entry && Date.now() - entry.ts < TTL ? (entry.data as T) : null;
  },
  set(key: string, data: any) {
    store.set(key, { data, ts: Date.now() });
  },
  // Invalidate all keys that start with a given prefix (e.g. bust('/articles') after a write).
  bust(prefix: string) {
    for (const key of store.keys()) {
      if (key.startsWith(prefix)) store.delete(key);
    }
  },
};
