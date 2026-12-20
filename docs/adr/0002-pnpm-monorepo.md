---
status: accepted
---

# pnpm workspaces monorepo

The web app and the feed server are separate deployables (Vercel and Railway) that share one contract: the Price Feed protocol. We keep them in one repo as pnpm workspaces (`apps/web`, `apps/feed`, `packages/*`) so the protocol's Zod schemas and types are written once and validated on both ends. A React Native client is a likely phase 2, so anything in `packages/` must stay free of React and DOM dependencies; UI stays inside the app that renders it.

The alternative, a single Next.js project with the server in a subfolder, has less ceremony but mixes Next's toolchain with a plain Node process and offers no home for a third client. Two repos were rejected because the shared contract would have to be duplicated or published.
