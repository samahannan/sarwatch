import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { defineConfig, devices } from "@playwright/test";
import { FEED_PORT, FEED_URL, WEB_PORT } from "./e2e/ports";

// Ports default to 3100/4100 and can be moved with E2E_WEB_PORT / E2E_FEED_PORT (see e2e/ports.ts)
// so two runs never collide. The feed/API env is fixed here so the suite never talks to a dev server
// or a deployed feed; only the Clerk and database values come from the root `.env` (see `webSecrets`).
const API_URL = FEED_URL;
// The `public-no-auth` project runs against its own web server, started without Clerk or database
// keys. Its port is derived from the web port so moving one keeps the two apart.
const NO_AUTH_WEB_PORT = WEB_PORT + 10;

// CI serves the production build (`next build` then `next start`), the same server users get;
// locally `next dev` is faster because it needs no build step.
const webCommand = (port: number) =>
  process.env.CI
    ? `pnpm --filter @sarwatch/web exec next build && pnpm --filter @sarwatch/web exec next start --port ${port}`
    : `pnpm --filter @sarwatch/web exec next dev --port ${port}`;

let rootEnv: Record<string, string | undefined> = {};
try {
  rootEnv = parseEnv(readFileSync(".env", "utf8"));
} catch {
  // No root `.env`: rely on the process environment.
}
/** A value from the process environment, else from the root `.env`. */
const envValue = (key: string) => process.env[key] || rootEnv[key];

/**
 * The Clerk and database values for the keyed web server. The app boots without them (see the
 * `public-no-auth` project), but the public projects test the signed-out Clerk UI, which needs
 * the publishable key; no test user is involved (`E2E_CLERK_USER_*` belong to the authed project).
 * Locally they come from the root `.env`; CI passes them as environment variables. `DATABASE_URL`
 * is forwarded for the authed project, which stars Stocks for real.
 */
function webSecrets(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of ["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "CLERK_SECRET_KEY", "DATABASE_URL"]) {
    const value = envValue(key);
    if (value) out[key] = value;
  }
  return out;
}

// Sign-in is on only with all three values (`isAuthConfigured` in the app). Public specs that
// need Clerk's real modal read this flag and skip otherwise; `public-no-auth` covers the keyless app.
process.env.E2E_AUTH_CONFIGURED = [
  "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
  "CLERK_SECRET_KEY",
  "DATABASE_URL",
].every((key) => !!envValue(key))
  ? "1"
  : "";

/** Projects named on the command line (`--project=a`, `--project a`, `-p a`); empty means all. */
function selectedProjects(argv: string[]): string[] {
  const names: string[] = [];
  argv.forEach((arg, i) => {
    if (arg.startsWith("--project=")) names.push(arg.slice("--project=".length));
    else if (arg === "--project" || arg === "-p") names.push(argv[i + 1] ?? "");
  });
  return names;
}
const selected = selectedProjects(process.argv);
// The keyless server is only built and started when its project can run.
const runNoAuth = selected.length === 0 || selected.includes("public-no-auth");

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

const noAuthServer = {
  command: webCommand(NO_AUTH_WEB_PORT),
  url: `http://localhost:${NO_AUTH_WEB_PORT}/markets`,
  env: {
    // Explicitly empty, so neither the process environment nor the root `.env` supplies them.
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "",
    CLERK_SECRET_KEY: "",
    DATABASE_URL: "",
    NEXT_PUBLIC_API_URL: API_URL,
    // Its own build output, so it does not clash with the server above.
    NEXT_DIST_DIR: ".next-no-auth",
  },
  reuseExistingServer: !process.env.CI,
  timeout: process.env.CI ? 300_000 : 120_000,
};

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
      // The app with no Clerk or database keys: it must boot, browse, and explain itself.
      name: "public-no-auth",
      testDir: "./e2e/public-no-auth",
      use: { ...devices["Desktop Chrome"], baseURL: `http://localhost:${NO_AUTH_WEB_PORT}` },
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
      command: webCommand(WEB_PORT),
      url: `http://localhost:${WEB_PORT}/markets`,
      env: { ...webSecrets(), NEXT_PUBLIC_API_URL: API_URL },
      reuseExistingServer: !process.env.CI,
      // A cold production build can take a while on a CI runner.
      timeout: process.env.CI ? 300_000 : 120_000,
    },
    ...(runNoAuth ? [noAuthServer] : []),
  ],
});
