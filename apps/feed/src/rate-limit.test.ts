import { describe, expect, it } from "vitest";
import { createIpRateLimiter, TokenBucket } from "./rate-limit.js";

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

describe("createIpRateLimiter", () => {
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
