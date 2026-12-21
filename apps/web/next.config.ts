import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Stop `next dev` from generating AGENTS.md; agent guidance lives in CLAUDE.md.
  agentRules: false,
  // Workspace packages ship TypeScript source.
  transpilePackages: ["@sarwatch/protocol", "@sarwatch/feed-client"],
};

export default nextConfig;
