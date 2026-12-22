---
status: accepted
---

# pnpm workspaces monorepo

The web app and the feed server are separate deployables (Vercel and Railway) that share one contract: the Price Feed protocol. We keep them in one repo as pnpm workspaces (`apps/web`, `apps/feed`, `packages/*`) so the protocol's Zod schemas and types are written once and validated on both ends. A React Native client is a likely phase 2, so anything in `packages/` must stay free of React and DOM dependencies; UI stays inside the app that renders it.

The alternative, a single Next.js project with the server in a subfolder, has less ceremony but mixes Next's toolchain with a plain Node process and offers no home for a third client. Two repos were rejected because the shared contract would have to be duplicated or published.

## Amendment 2026-12-22 (pnpm version is not pinned)

The monorepo decision stands. What changes is how strictly the pnpm version is fixed. The scaffold pinned it exactly (`packageManager: pnpm@10.34.10`, `engines.pnpm: >=10 <11`). Once pnpm 12 became the latest, anyone who installed pnpm fresh could not install the repo. A clone-and-run project should not depend on one exact tool version, so the pin is gone on purpose. Do not add it back.

- `package.json` has no `packageManager` field and no `engines.pnpm`. Any pnpm from 9 to 12 installs the repo, runs `check` and builds it; the lockfile format (`9.0`) is the same for all of them.
- Turborepo needs a declared package manager within one major version, so `devEngines.packageManager` declares pnpm `^10.0.0` with `onFail: "warn"`. Other versions only print a warning.
- pnpm 11 and later fail an install on build scripts nobody approved or skipped. esbuild's install script, which only re-checks its prebuilt binary, is skipped in `pnpm-workspace.yaml` through both `ignoredBuiltDependencies` (pnpm 10) and `allowBuilds` (pnpm 11 and later). pnpm 9 reads neither and runs the script, which is harmless.
- CI names pnpm 10 in `pnpm/action-setup`, so CI runs the latest pnpm 10.x. Vercel and Railway pick a pnpm version themselves, from the lockfile format or their own default.
