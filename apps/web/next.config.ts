import { resolve } from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// One `.env` at the repo root serves both apps; Next only reads the one in apps/web by default.
// Next has already loaded (and cached) its own env by the time this file runs, so the reload
// must be forced or the call is a no-op and the root `.env` is silently ignored.
loadEnvConfig(
  resolve(import.meta.dirname, "../.."),
  process.env.NODE_ENV !== "production",
  console,
  true,
);

const nextConfig: NextConfig = {
  // The no-auth E2E server builds beside the normal one, so it needs its own output directory.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Stop `next dev` from generating AGENTS.md; agent guidance lives in CLAUDE.md.
  agentRules: false,
  experimental: {
    // Also writes an upgrade-reminder block into AGENTS.md on every `next dev`.
    agentUpgrade: false,
  },
  // Workspace packages ship TypeScript source.
  transpilePackages: ["@sarwatch/protocol", "@sarwatch/feed-client"],
};

export default nextConfig;
