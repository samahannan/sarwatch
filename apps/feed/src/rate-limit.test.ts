import { describe, expect, it } from "vitest";
import { createIpRateLimiter, MAX_TRACKED_IPS, TokenBucket } from "./rate-limit.js";

describe("TokenBucket", () => {
  it("allows a burst, then refills over time", () => {
    const bucket = new TokenBucket(10, 3, 0);
    expect([0, 0, 0, 0].map(() => bucket.take(0))).toEqual([true, true, true, false]);
    expect(bucket.take(50)).toBe(false); // half a token
    expect(bucket.take(100)).toBe(true); // one token after 100 ms at 10/s
  });

  it("reports whole seconds until the next token, at least 1", () => {
    const bucket = new TokenBucket(20, 1, 0);
    bucket.take(0);
    expect(bucket.retryAfterSeconds(0)).toBe(1);
    const slow = new TokenBucket(0.25, 1, 0);
    slow.take(0);
    expect(slow.retryAfterSeconds(0)).toBe(4);
  });
});

describe("clock steps", () => {
  it("does not mint or lose tokens when the clock goes backwards", () => {
    const bucket = new TokenBucket(10, 2, 1000);
    bucket.take(1000);
    bucket.take(1000);
    expect(bucket.take(0)).toBe(false); // stepped back: no refill, no negative elapsed
    expect(bucket.take(1100)).toBe(true); // 100 ms after the high-water mark
  });
});

describe("createIpRateLimiter", () => {
  it("stays bounded under a flood of distinct IPs and prunes idle buckets", () => {
    let t = 0;
    const limiter = createIpRateLimiter({ perSecond: 1, burst: 2, now: () => t });
    for (let i = 0; i < MAX_TRACKED_IPS + 500; i++) limiter.check(`ip-${i}`);
    expect(limiter.tracked).toBeLessThanOrEqual(MAX_TRACKED_IPS);
    t = 10_000; // every bucket is full again
    limiter.check("fresh");
    expect(limiter.tracked).toBeLessThanOrEqual(MAX_TRACKED_IPS);
    for (let i = 0; i < MAX_TRACKED_IPS; i++) limiter.check(`more-${i}`);
    expect(limiter.tracked).toBeLessThanOrEqual(MAX_TRACKED_IPS);
  });

  it("can be disabled", () => {
    const limiter = createIpRateLimiter({ burst: 1, disabled: true, now: () => 0 });
    for (let i = 0; i < 100; i++) expect(limiter.check("a").ok).toBe(true);
  });

  it("limits each IP separately", () => {
    let t = 0;
    const limiter = createIpRateLimiter({ perSecond: 1, burst: 2, now: () => t });
    expect(limiter.check("1.1.1.1").ok).toBe(true);
    expect(limiter.check("1.1.1.1").ok).toBe(true);
    expect(limiter.check("1.1.1.1")).toEqual({ ok: false, retryAfterSeconds: 1 });
    expect(limiter.check("2.2.2.2").ok).toBe(true);
    t = 1000;
    expect(limiter.check("1.1.1.1").ok).toBe(true);
  });
});
