import { describe, expect, it } from "vitest";
import { limitKey } from "./ip.js";

describe("limitKey", () => {
  it("keeps IPv4 and unwraps IPv4-mapped IPv6", () => {
    expect(limitKey("203.0.113.7")).toBe("203.0.113.7");
    expect(limitKey("::ffff:203.0.113.7")).toBe("203.0.113.7");
  });

  it("reduces IPv6 to its /64 prefix, however it is written", () => {
    const key = "2001:db8:1:2::/64";
    expect(limitKey("2001:db8:1:2:aaaa:bbbb:cccc:dddd")).toBe(key);
    expect(limitKey("2001:DB8:1:2::1")).toBe(key);
    expect(limitKey("2001:0db8:0001:0002:0000:0000:0000:0009")).toBe(key);
    expect(limitKey("2001:db8:1:3::1")).not.toBe(key);
    expect(limitKey("fe80::1%eth0")).toBe("fe80:0:0:0::/64");
  });

  it("leaves malformed values alone", () => {
    expect(limitKey("not:an:ip:::x")).toBe("not:an:ip:::x");
  });
});
