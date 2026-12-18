import "server-only";

// Per-instance sliding window rate limiter.
const hits = new Map<string, number[]>();

export type RateLimitStatus = {
  allowed: boolean;
  remaining: number;
  resetInSeconds: number;
};

export function checkRateLimit(key: string, limit = 12, windowMs = 60_000): RateLimitStatus {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    const oldest = recent[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      resetInSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }
  recent.push(now);
  hits.set(key, recent);
  return {
    allowed: true,
    remaining: Math.max(0, limit - recent.length),
    resetInSeconds: Math.ceil(windowMs / 1000),
  };
}

export function allow(key: string, limit = 12, windowMs = 60_000) {
  return checkRateLimit(key, limit, windowMs).allowed;
}
