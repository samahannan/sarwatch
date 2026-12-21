import { resolve } from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// One `.env` at the repo root serves both apps; Next only reads the one in apps/web by default.
loadEnvConfig(resolve(import.meta.dirname, "../.."));

const nextConfig: NextConfig = {
  // Stop `next dev` from generating AGENTS.md; agent guidance lives in CLAUDE.md.
  agentRules: false,
  // Workspace packages ship TypeScript source.
  transpilePackages: ["@sarwatch/protocol", "@sarwatch/feed-client"],
};

export default nextConfig;
