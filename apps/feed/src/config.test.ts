import { describe, expect, it } from "vitest";
import { isOriginAllowed, loadConfig, parseOrigins } from "./config.js";

describe("parseOrigins", () => {
  it("splits, trims and drops trailing slashes and empty entries", () => {
    expect(parseOrigins(" https://a.app/ , ,https://b.app")).toEqual([
      "https://a.app",
      "https://b.app",
    ]);
  });

  it("lowercases entries so matching is case-insensitive for exact and wildcard forms", () => {
    const allowed = parseOrigins("https://Sarwatch.Vercel.app, https://Sarwatch-*-Team.vercel.app");
    expect(allowed).toEqual(["https://sarwatch.vercel.app", "https://sarwatch-*-team.vercel.app"]);
    expect(isOriginAllowed("https://sarwatch.vercel.app", allowed)).toBe(true);
    expect(isOriginAllowed("https://SARWATCH.vercel.app", allowed)).toBe(true);
    expect(isOriginAllowed("https://sarwatch-abc-team.vercel.app", allowed)).toBe(true);
  });

  it("keeps wildcard patterns", () => {
    expect(parseOrigins("https://sarwatch-*.vercel.app")).toEqual([
      "https://sarwatch-*.vercel.app",
    ]);
  });

  it("ignores malformed patterns", () => {
    expect(
      parseOrigins(
        "*,https://*,https://*.com,sarwatch-*.vercel.app,https://a.app/path,https://ok.app",
      ),
    ).toEqual(["https://ok.app"]);
  });

  it("is loaded into the config", () => {
    expect(loadConfig({ ALLOWED_ORIGINS: "https://*.vercel.app" }).allowedOrigins).toEqual([
      "https://*.vercel.app",
    ]);
  });
});

describe("environment", () => {
  it("allows localhost unless NODE_ENV is production", () => {
    expect(loadConfig({}).allowLocalhost).toBe(true);
    expect(loadConfig({ NODE_ENV: "development" }).allowLocalhost).toBe(true);
    expect(loadConfig({ NODE_ENV: "production" }).allowLocalhost).toBe(false);
  });

  it("trusts the proxy only when TRUST_PROXY=1", () => {
    expect(loadConfig({}).trustProxy).toBe(false);
    expect(loadConfig({ TRUST_PROXY: "true" }).trustProxy).toBe(false);
    expect(loadConfig({ TRUST_PROXY: "1" }).trustProxy).toBe(true);
  });
});

describe("limit overrides", () => {
  it("are unset by default and read from FEED_RATE_LIMIT_DISABLED / FEED_CONNECTIONS_PER_IP", () => {
    expect(loadConfig({}).rateLimit).toBeUndefined();
    expect(loadConfig({}).socketLimits).toBeUndefined();
    const config = loadConfig({ FEED_RATE_LIMIT_DISABLED: "1", FEED_CONNECTIONS_PER_IP: "1000" });
    expect(config.rateLimit).toEqual({ disabled: true });
    expect(config.candlesRateLimit).toEqual({ disabled: true });
    expect(loadConfig({}).candlesRateLimit).toBeUndefined();
    expect(config.socketLimits).toEqual({ connectionsPerIp: 1000 });
    expect(loadConfig({ FEED_CONNECTIONS_PER_IP: "x" }).socketLimits).toBeUndefined();
  });
});

describe("isOriginAllowed", () => {
  it("rejects localhost when it is switched off, but still honours the list", () => {
    expect(isOriginAllowed("http://localhost:3000", [], false)).toBe(false);
    expect(isOriginAllowed("http://127.0.0.1:3000", [], false)).toBe(false);
    expect(isOriginAllowed("https://a.app", ["https://a.app"], false)).toBe(true);
  });

  const allowed = ["https://sarwatch.vercel.app", "https://sarwatch-*.vercel.app"];

  it("always allows localhost", () => {
    expect(isOriginAllowed("http://localhost:3000", [])).toBe(true);
    expect(isOriginAllowed("http://127.0.0.1:3100", [])).toBe(true);
  });

  it("matches exact origins", () => {
    expect(isOriginAllowed("https://sarwatch.vercel.app", allowed)).toBe(true);
    expect(isOriginAllowed("https://other.vercel.app", allowed)).toBe(false);
  });

  it("matches a wildcard against a run of letters, digits and hyphens", () => {
    expect(isOriginAllowed("https://sarwatch-git-feat-x-team.vercel.app", allowed)).toBe(true);
    expect(isOriginAllowed("https://sarwatch-abc123.vercel.app", allowed)).toBe(true);
    expect(isOriginAllowed("https://anything.vercel.app", ["https://*.vercel.app"])).toBe(true);
  });

  it("does not match a different suffix, extra dots or another scheme", () => {
    expect(isOriginAllowed("https://sarwatch-abc.vercel.app.evil.com", allowed)).toBe(false);
    expect(isOriginAllowed("https://sarwatch-abc.evil.com", allowed)).toBe(false);
    expect(isOriginAllowed("https://sarwatch-a.b.vercel.app", allowed)).toBe(false);
    expect(isOriginAllowed("https://x.evil.vercel.app", ["https://*.vercel.app"])).toBe(false);
    expect(isOriginAllowed("http://sarwatch-abc.vercel.app", allowed)).toBe(false);
    expect(isOriginAllowed("https://sarwatch-.vercel.app", allowed)).toBe(false);
    expect(isOriginAllowed("https://evil.com/?https://sarwatch-a.vercel.app", allowed)).toBe(false);
  });

  it("escapes everything but the asterisk", () => {
    expect(isOriginAllowed("https://sarwatchXvercel.app", ["https://sarwatch.vercel.app"])).toBe(
      false,
    );
    expect(
      isOriginAllowed("https://sarwatch-aXvercel.app", ["https://sarwatch-*.vercel.app"]),
    ).toBe(false);
  });

  it("ignores malformed patterns", () => {
    expect(isOriginAllowed("https://anything.com", ["*", "https://*", "https://*.com"])).toBe(
      false,
    );
  });
});
