export const DEFAULT_PORT = 4000;
export const DEFAULT_SEED = "sarwatch";

export interface FeedConfig {
  port: number;
  seed: string;
  allowedOrigins: string[];
  /** Localhost origins pass the Origin check only outside production (`NODE_ENV`). */
  allowLocalhost: boolean;
  /** Take the client IP from `X-Real-IP` (set `TRUST_PROXY=1` behind a proxy like Railway's). */
  trustProxy: boolean;
  /** HTTP limiter overrides (E2E turns it off); omitted means the defaults. */
  rateLimit?: { disabled?: boolean };
  candlesRateLimit?: { disabled?: boolean };
  socketLimits?: { connectionsPerIp?: number };
}

export function resolvePort(raw: string | undefined): number {
  const port = Number.parseInt(raw ?? "", 10);
  return Number.isInteger(port) && port > 0 ? port : DEFAULT_PORT;
}

/**
 * Comma-separated origins. Entries may contain `*` (see `isOriginAllowed`); entries that are not
 * a valid origin or origin pattern are dropped. Entries are lowercased: scheme and host are
 * case-insensitive, and a browser always sends them lowercase.
 */
export function parseOrigins(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((o) => o.trim().replace(/\/$/, "").toLowerCase())
    .filter((o) => o !== "" && isValidOriginEntry(o));
}

function positiveInt(raw: string | undefined): number | undefined {
  const n = Number.parseInt(raw ?? "", 10);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export function loadConfig(env: Record<string, string | undefined>): FeedConfig {
  return {
    port: resolvePort(env.PORT),
    seed: env.FEED_SIMULATION_SEED?.trim() || DEFAULT_SEED,
    allowedOrigins: parseOrigins(env.ALLOWED_ORIGINS),
    allowLocalhost: env.NODE_ENV !== "production",
    trustProxy: env.TRUST_PROXY === "1",
    ...(env.FEED_RATE_LIMIT_DISABLED === "1"
      ? { rateLimit: { disabled: true }, candlesRateLimit: { disabled: true } }
      : {}),
    ...(positiveInt(env.FEED_CONNECTIONS_PER_IP)
      ? { socketLimits: { connectionsPerIp: positiveInt(env.FEED_CONNECTIONS_PER_IP) } }
      : {}),
  };
}

const LOCALHOST = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const ORIGIN_ENTRY = /^(https?):\/\/([a-z0-9*.-]+)(:\d+)?$/i;

/** What one `*` stands for: letters, digits and hyphens, never a dot. */
const WILDCARD = "[a-z0-9-]+";

/**
 * An entry is `scheme://host[:port]`. A `*` may appear in the host, but never in its last two
 * labels, so `https://*.com` or `https://*` cannot open the feed to the world.
 */
function isValidOriginEntry(entry: string): boolean {
  const match = ORIGIN_ENTRY.exec(entry);
  if (!match) return false;
  const labels = (match[2] ?? "").split(".");
  if (labels.some((l) => l === "")) return false;
  if (!entry.includes("*")) return true;
  return labels.length >= 3 && !labels.slice(-2).some((l) => l.includes("*"));
}

const patternCache = new Map<string, RegExp | null>();

/** Anchored regex for a wildcard entry; everything but `*` is escaped. Null if malformed. */
function patternFor(entry: string): RegExp | null {
  const cached = patternCache.get(entry);
  if (cached !== undefined) return cached;
  const regex = isValidOriginEntry(entry)
    ? new RegExp(
        `^${entry
          .split("*")
          .map((part) => part.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&"))
          .join(WILDCARD)}$`,
        "i",
      )
    : null;
  patternCache.set(entry, regex);
  return regex;
}

/**
 * Localhost origins are allowed when `allowLocalhost` (default; the feed passes false in
 * production), plus any origin listed in `allowedOrigins`. A listed
 * entry may contain `*`, which matches one or more of `[a-z0-9-]` (so `https://sarwatch-*.vercel.app`
 * matches a preview URL but not `https://sarwatch-a.b.vercel.app`). The scheme must match.
 */
export function isOriginAllowed(
  origin: string,
  allowedOrigins: readonly string[],
  allowLocalhost = true,
): boolean {
  if ((allowLocalhost && LOCALHOST.test(origin)) || allowedOrigins.includes(origin.toLowerCase()))
    return true;
  return allowedOrigins.some((entry) => entry.includes("*") && patternFor(entry)?.test(origin));
}
