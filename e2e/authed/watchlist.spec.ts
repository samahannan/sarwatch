import { clerk, setupClerkTestingToken } from "@clerk/testing/playwright";
import { type Browser, expect, type Locator, type Page, test } from "@playwright/test";

const EMAIL = process.env.E2E_CLERK_USER_EMAIL as string;
const PASSWORD = process.env.E2E_CLERK_USER_PASSWORD as string;

/** The slice of `window.Clerk` the sign-in flow uses. */
interface ClerkInPage {
  client: {
    signIn: {
      create(params: {
        strategy: "password";
        identifier: string;
        password: string;
      }): Promise<Attempt>;
    };
  };
  setActive(params: { session: string | null }): Promise<void>;
}
interface Attempt {
  status: string;
  createdSessionId: string | null;
  prepareSecondFactor(params: { strategy: "email_code" }): Promise<unknown>;
  attemptSecondFactor(params: { strategy: "email_code"; code: string }): Promise<Attempt>;
}

/** Clerk's fixed verification code for test emails (`+clerk_test`). */
const TEST_CODE = "424242";

/**
 * Sign the dedicated test user in with the Clerk testing token. `clerk.signIn` from
 * `@clerk/testing` does the password sign-in but silently does nothing when the instance answers
 * `needs_client_trust` (Client Trust asks new devices for an email code), so the flow runs here:
 * password first, then the test code for the second factor when Clerk asks for it.
 */
async function signIn(page: Page) {
  await setupClerkTestingToken({ page });
  // Clerk must be loaded on the page before it can sign in.
  await page.goto("/markets");
  await clerk.loaded({ page });
  const status = await page.evaluate(
    async ({ identifier, password, code }) => {
      const { Clerk } = window as unknown as { Clerk: ClerkInPage };
      let attempt = await Clerk.client.signIn.create({
        strategy: "password",
        identifier,
        password,
      });
      if (attempt.status === "needs_client_trust" || attempt.status === "needs_second_factor") {
        await attempt.prepareSecondFactor({ strategy: "email_code" });
        attempt = await attempt.attemptSecondFactor({ strategy: "email_code", code });
      }
      if (attempt.status === "complete")
        await Clerk.setActive({ session: attempt.createdSessionId });
      return attempt.status as string;
    },
    { identifier: EMAIL, password: PASSWORD, code: TEST_CODE },
  );
  expect(status).toBe("complete");
  // The session cookie the server reads lands a moment after Clerk reports the session.
  await expect
    .poll(async () => (await page.context().cookies()).some((c) => c.name === "__session"))
    .toBe(true);
  await expect(page.getByRole("button", { name: "Sign in" })).toHaveCount(0);
}

/** Unstar everything the test user has starred, through the API, so runs start and end clean. */
async function clearWatchlist(browser: Browser, baseURL: string) {
  const context = await browser.newContext({ baseURL });
  try {
    const page = await context.newPage();
    await signIn(page);
    const res = await context.request.get("/api/watchlist");
    expect(res.status(), await res.text()).toBe(200);
    const { symbols } = (await res.json()) as { symbols: string[] };
    for (const symbol of symbols) {
      const del = await context.request.delete(`/api/watchlist/${symbol}`);
      expect(del.ok()).toBe(true);
    }
  } finally {
    await context.close();
  }
}

const baseURL = () => test.info().project.use.baseURL as string;

test.describe.configure({ mode: "serial" });

test.beforeAll(async ({ browser }) => {
  await clearWatchlist(browser, baseURL());
});
test.afterAll(async ({ browser }) => {
  await clearWatchlist(browser, baseURL());
});
test.beforeEach(async ({ page }) => {
  await signIn(page);
});

/** Navigate and wait until Clerk has hydrated as signed in, so a star click is not swallowed. */
async function open(page: Page, url: string) {
  await page.goto(url);
  await expect(page.getByRole("button", { name: "Open user menu" })).toBeVisible();
}

/** Click a star and wait for the server to confirm, so a later navigation cannot cancel the write. */
async function toggle(page: Page, star: Locator) {
  const saved = page.waitForResponse(
    (res) => /\/api\/watchlist\/[A-Z]+$/.test(res.url()) && res.request().method() !== "GET",
  );
  await star.click();
  expect((await saved).ok()).toBe(true);
}

const watchlistTab = (page: Page, count: number) =>
  page.getByRole("tab", { name: `Watchlist · ${count}` });
const list = (page: Page) => page.getByRole("list", { name: "Stocks" });
const rows = (page: Page) => list(page).getByRole("listitem");
/** A star in the list; on desktop the pane beside it has a star for the selected Stock too. */
const rowStar = (page: Page, name: string) => list(page).getByRole("button", { name });

test("stars AAPL from a row and lists it on the Watchlist tab", async ({ page }) => {
  await open(page, "/markets");
  await toggle(page, rowStar(page, "Add AAPL to watchlist"));
  await expect(rowStar(page, "Remove AAPL from watchlist")).toBeVisible();
  await expect(watchlistTab(page, 1)).toBeVisible();

  await watchlistTab(page, 1).click();
  await expect(page).toHaveURL(/tab=watchlist/);
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("Apple Inc.");
});

test("stars MSFT from its detail page, then unstars it", async ({ page }) => {
  await open(page, "/markets/MSFT");
  await toggle(page, page.getByRole("button", { name: "Add MSFT to watchlist" }));
  await expect(page.getByRole("button", { name: "Remove MSFT from watchlist" })).toBeVisible();

  await open(page, "/markets?tab=watchlist");
  await expect(watchlistTab(page, 2)).toBeVisible();
  await expect(rows(page)).toHaveCount(2);

  // Unstar inside the tab: the row and the count follow.
  await toggle(page, rowStar(page, "Remove MSFT from watchlist"));
  await expect(watchlistTab(page, 1)).toBeVisible();
  await expect(rows(page)).toHaveCount(1);
});

test("keeps AAPL starred after a reload, and unstarring it shows the empty state", async ({
  page,
}) => {
  await open(page, "/markets?tab=watchlist");
  await expect(watchlistTab(page, 1)).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Open user menu" })).toBeVisible();
  await expect(watchlistTab(page, 1)).toBeVisible();
  await expect(rows(page)).toHaveCount(1);
  await expect(rowStar(page, "Remove AAPL from watchlist")).toBeVisible();

  await toggle(page, rowStar(page, "Remove AAPL from watchlist"));
  await expect(page.getByRole("heading", { name: "Nothing starred yet" })).toBeVisible();
  await page.getByRole("button", { name: "Browse all stocks" }).click();
  await expect(page).not.toHaveURL(/tab=watchlist/);
  await expect(page.getByRole("tab", { name: "All" })).toHaveAttribute("aria-selected", "true");
});
