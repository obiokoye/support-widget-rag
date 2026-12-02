/**
 * A tiny fixed-window rate limiter, like Laravel's RateLimiter::attempt().
 *
 * A public chat widget is an open door to your LLM bill, so each visitor
 * (by IP) gets a limited number of questions per minute. This is in-memory,
 * so on serverless hosts it's per instance: good enough to stop casual
 * abuse. For a busy site, back it with Redis (e.g. Upstash) instead.
 */

export class RateLimiter {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs = 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  /** Returns true if allowed, false if the key is over its limit. */
  attempt(key: string): { allowed: boolean; retryAfterSeconds: number } {
    const now = this.now();
    let entry = this.hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + this.windowMs };
      this.hits.set(key, entry);
    }
    if (this.hits.size > 10_000) this.prune(now);
    entry.count++;
    return { allowed: entry.count <= this.limit, retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000) };
  }

  private prune(now: number) {
    for (const [key, entry] of this.hits) if (entry.resetAt <= now) this.hits.delete(key);
  }
}

/** Best-effort client IP from proxy headers (Vercel sets x-forwarded-for). */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "anonymous";
}
