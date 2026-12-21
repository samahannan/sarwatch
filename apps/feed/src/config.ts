export const DEFAULT_PORT = 4000;
export const DEFAULT_SEED = "sarwatch";

export interface FeedConfig {
  port: number;
  seed: string;
  allowedOrigins: string[];
}

export function resolvePort(raw: string | undefined): number {
  const port = Number.parseInt(raw ?? "", 10);
  return Number.isInteger(port) && port > 0 ? port : DEFAULT_PORT;
}

export function parseOrigins(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((o) => o.trim().replace(/\/$/, ""))
    .filter(Boolean);
}

export function loadConfig(env: Record<string, string | undefined>): FeedConfig {
  return {
    port: resolvePort(env.PORT),
    seed: env.FEED_SIMULATION_SEED?.trim() || DEFAULT_SEED,
    allowedOrigins: parseOrigins(env.ALLOWED_ORIGINS),
  };
}

const LOCALHOST = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/** Localhost origins are always allowed, plus any origin listed in `allowedOrigins`. */
export function isOriginAllowed(origin: string, allowedOrigins: readonly string[]): boolean {
  return LOCALHOST.test(origin) || allowedOrigins.includes(origin);
}
