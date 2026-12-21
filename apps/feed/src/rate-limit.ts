/** A token bucket: `burst` tokens at most, refilled at `perSecond`. Time comes from the caller. */
export class TokenBucket {
  private tokens: number;
  private last: number;
  constructor(
    private readonly perSecond: number,
    private readonly burst: number,
    now: number,
  ) {
    this.tokens = burst;
    this.last = now;
  }

  /** Take one token; false when the bucket is empty. */
  take(now: number): boolean {
    this.refill(now);
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }

  /** Whole seconds (at least 1) until a token is available. */
  retryAfterSeconds(now: number): number {
    this.refill(now);
    return Math.max(1, Math.ceil((1 - this.tokens) / this.perSecond));
  }

  /** True once the bucket is full again, so a per-IP entry can be dropped. */
  isFull(now: number): boolean {
    this.refill(now);
    return this.tokens >= this.burst;
  }

  private refill(now: number) {
    this.tokens = Math.min(
      this.burst,
      this.tokens + (Math.max(0, now - this.last) / 1000) * this.perSecond,
    );
    this.last = Math.max(this.last, now);
  }
}

export interface RateLimitOptions {
  /** Sustained requests per second per IP. Default 20. */
  perSecond?: number;
  /** Burst size per IP. Default 40. */
  burst?: number;
  /** Switch the limiter off (E2E, where parallel workers share one IP). */
  disabled?: boolean;
  /** Monotonic time in ms (real time, not the simulated clock). Default performance.now. */
  now?: () => number;
}

export type RateLimitResult = { ok: true } | { ok: false; retryAfterSeconds: number };

export const MAX_TRACKED_IPS = 10_000;

/** Per-IP token buckets; idle (full) buckets are pruned so memory stays bounded. */
export function createIpRateLimiter(options: RateLimitOptions = {}) {
  const perSecond = options.perSecond ?? 20;
  const burst = options.burst ?? 40;
  const now = options.now ?? (() => performance.now());
  const buckets = new Map<string, TokenBucket>();

  const prune = (t: number) => {
    for (const [ip, bucket] of buckets) if (bucket.isFull(t)) buckets.delete(ip);
    // Still over the bound (a flood of distinct IPs): drop the oldest entries.
    for (const ip of buckets.keys()) {
      if (buckets.size < MAX_TRACKED_IPS) break;
      buckets.delete(ip);
    }
  };

  return {
    /** Number of IPs currently tracked (for tests). */
    get tracked() {
      return buckets.size;
    },
    check(ip: string): RateLimitResult {
      if (options.disabled) return { ok: true };
      const t = now();
      let bucket = buckets.get(ip);
      if (!bucket) {
        if (buckets.size >= MAX_TRACKED_IPS) prune(t);
        bucket = new TokenBucket(perSecond, burst, t);
        buckets.set(ip, bucket);
      }
      if (bucket.take(t)) return { ok: true };
      return { ok: false, retryAfterSeconds: bucket.retryAfterSeconds(t) };
    },
  };
}
