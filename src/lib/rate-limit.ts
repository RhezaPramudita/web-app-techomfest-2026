// shortcut: rate limit di memori per instance, pindah ke Redis/Upstash jika skala produksi multi-region
const buckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests = 20,
  windowMs = 60_000,
  now = Date.now(),
): boolean {
  const existing = buckets.get(key) ?? [];
  const recent = existing.filter((ts) => now - ts < windowMs);

  if (recent.length >= maxRequests) {
    buckets.set(key, recent);
    return false;
  }

  recent.push(now);
  buckets.set(key, recent);

  if (buckets.size > 500) {
    for (const [k, list] of buckets.entries()) {
      if (list.every((ts) => now - ts >= windowMs)) buckets.delete(k);
    }
  }

  return true;
}