import "server-only";

// Simple per-instance sliding window. Good enough to stop accidental hammering of the AI endpoint;
// use a shared store (for example Redis) if you run many server instances.
const hits = new Map<string, number[]>();

export function allow(key: string, limit = 8, windowMs = 60_000) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}
