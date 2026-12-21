import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig, devices } from "@playwright/test";
import { FEED_PORT, FEED_URL, WEB_PORT } from "./e2e/ports";

// Ports default to 3100/4100 and can be moved with E2E_WEB_PORT / E2E_FEED_PORT (see e2e/ports.ts)
// so two runs never collide. The feed/API env is fixed here so the suite never talks to a dev server
// or a deployed feed; only the Clerk and database values come from the root `.env` (see `webSecrets`).
const API_URL = FEED_URL;

// CI serves the production build (`next build` then `next start`), the same server users get;
// locally `next dev` is faster because it needs no build step.
const WEB_COMMAND = process.env.CI
  ? `pnpm --filter @sarwatch/web exec next build && pnpm --filter @sarwatch/web exec next start --port ${WEB_PORT}`
  : `pnpm --filter @sarwatch/web exec next dev --port ${WEB_PORT}`;

let rootEnv: Record<string, string | undefined> = {};
try {
  rootEnv = parseEnv(readFileSync(".env", "utf8"));
} catch {
  // No root `.env`: rely on the process environment.
}
/** A value from the process environment, else from the root `.env`. */
const envValue = (key: string) => process.env[key] || rootEnv[key];

/**
 * The web app cannot boot without Clerk: `<ClerkProvider>` needs the publishable key and the
 * proxy needs the secret key. The public projects sign nobody in, so those two are all they need
 * (no test user; `E2E_CLERK_USER_*` belong to the authed project). Locally they come from the
 * root `.env`; CI passes them as environment variables. `DATABASE_URL` is forwarded for the
 * authed project, which stars Stocks for real.
 */
function webSecrets(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of ["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "CLERK_SECRET_KEY", "DATABASE_URL"]) {
    const value = envValue(key);
    if (value) out[key] = value;
  }
  return out;
}

/** Everything the authed project needs; without all of it the project is skipped. */
const AUTHED_ENV = [
  "CLERK_SECRET_KEY",
  "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
  "E2E_CLERK_USER_EMAIL",
  "E2E_CLERK_USER_PASSWORD",
  "DATABASE_URL",
] as const;
const missingAuthedEnv = AUTHED_ENV.filter((key) => !envValue(key));
const runAuthed = missingAuthedEnv.length === 0;
if (runAuthed) {
  // Workers and `clerkSetup()` read these from the process environment.
  for (const key of AUTHED_ENV) process.env[key] = envValue(key);
} else if (!("TEST_WORKER_INDEX" in process.env)) {
  // The config is loaded by the runner and by every worker; only the runner prints the notice.
  console.log(
    `[e2e] Skipping the "authed" project: missing ${missingAuthedEnv.join(", ")}. ` +
      "See e2e/authed/README.md.",
  );
}

export default defineConfig({
  testDir: "./e2e",
  globalSetup: runAuthed ? "./e2e/authed/global-setup.ts" : undefined,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["html", { open: "never", outputFolder: "playwright-report" }], ["list"]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "public",
      testDir: "./e2e/public",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "public-mobile",
      testDir: "./e2e/public",
      // iPhone-sized viewport on Chromium (the only browser installed in CI).
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } },
    },
    {
      name: "authed",
      testDir: "./e2e/authed",
      use: { ...devices["Desktop Chrome"] },
      // Always defined so `--project=authed` is never an unknown project; without the signed-in
      // env it simply matches no tests (run with `--pass-with-no-tests` to exit 0).
      testIgnore: runAuthed ? [] : [/.*/],
    },
  ],
  webServer: [
    {
      // Non-watching feed server with a fixed simulation seed.
      command: "pnpm --filter @sarwatch/feed exec tsx src/main.ts",
      url: `${API_URL}/stocks`,
      // Development mode, so localhost origins stay allowed (production rejects them).
      // Parallel workers share 127.0.0.1, so for this feed only the HTTP rate limits (general and
      // /candles) are switched off and the per-IP connection limit is raised.
      env: {
        PORT: String(FEED_PORT),
        FEED_SIMULATION_SEED: "e2e-fixed",
        NODE_ENV: "development",
        FEED_RATE_LIMIT_DISABLED: "1",
        FEED_CONNECTIONS_PER_IP: "1000",
      },
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: WEB_COMMAND,
      url: `http://localhost:${WEB_PORT}/markets`,
      env: { ...webSecrets(), API_URL, NEXT_PUBLIC_API_URL: API_URL },
      reuseExistingServer: !process.env.CI,
      // A cold production build can take a while on a CI runner.
      timeout: process.env.CI ? 300_000 : 120_000,
    },
  ],
});
