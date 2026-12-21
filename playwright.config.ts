import { defineConfig, devices } from "@playwright/test";

// Ports and env are fixed here so the suite does not depend on the root `.env`.
const FEED_PORT = 4100;
const WEB_PORT = 3100;
const API_URL = `http://localhost:${FEED_PORT}`;

// CI serves the production build (`next build` then `next start`), the same server users get;
// locally `next dev` is faster because it needs no build step.
const WEB_COMMAND = process.env.CI
  ? `pnpm --filter @sarwatch/web exec next build && pnpm --filter @sarwatch/web exec next start --port ${WEB_PORT}`
  : `pnpm --filter @sarwatch/web exec next dev --port ${WEB_PORT}`;

export default defineConfig({
  testDir: "./e2e",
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
  ],
  webServer: [
    {
      // Non-watching feed server with a fixed simulation seed.
      command: "pnpm --filter @sarwatch/feed exec tsx src/main.ts",
      url: `${API_URL}/stocks`,
      env: { PORT: String(FEED_PORT), FEED_SIMULATION_SEED: "e2e-fixed" },
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      command: WEB_COMMAND,
      url: `http://localhost:${WEB_PORT}/markets`,
      env: { API_URL, NEXT_PUBLIC_API_URL: API_URL },
      reuseExistingServer: !process.env.CI,
      // A cold production build can take a while on a CI runner.
      timeout: process.env.CI ? 300_000 : 120_000,
    },
  ],
});
