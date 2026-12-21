import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, type TestInfo, test } from "@playwright/test";

const isDesk = (testInfo: TestInfo) => testInfo.project.name === "public";

/**
 * Runs axe (WCAG 2.0/2.1 A and AA) and fails on any serious or critical violation, attaching the
 * full results to the report. Handoff 5.4 accepts dimmed (50%) figures as a contrast exception;
 * if axe ever flags them, exclude only those elements here, never the whole rule.
 */
async function expectNoSeriousViolations(page: Page, testInfo: TestInfo, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  await testInfo.attach(`axe-${label}.json`, {
    body: JSON.stringify(results, null, 2),
    contentType: "application/json",
  });
  const serious = results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({
      id: v.id,
      impact: v.impact,
      nodes: v.nodes.map((n) => `${n.target.join(" ")} :: ${n.html.slice(0, 160)}`),
    }));
  expect(serious, `axe: ${label}`).toEqual([]);
}

/** Prices have arrived, so rows show real figures rather than placeholders. */
async function ready(page: Page) {
  await expect(page.getByText("100 stocks · Live")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId("figures-AAPL")).toContainText(/\d/, { timeout: 10_000 });
}

test.describe("/", () => {
  test("marketing page", async ({ page }, testInfo) => {
    await page.goto("/");
    await expect(page.getByTestId("ticker-AAPL").first()).toContainText(/\$\d/, {
      timeout: 10_000,
    });
    await expectNoSeriousViolations(page, testInfo, "marketing");
  });
});

test.describe("/markets", () => {
  test("default state", async ({ page }, testInfo) => {
    await page.goto("/markets");
    await ready(page);
    await expectNoSeriousViolations(page, testInfo, "markets-default");
  });

  test("with search text", async ({ page }, testInfo) => {
    await page.goto("/markets");
    await ready(page);
    await page.getByRole("searchbox", { name: "Search by symbol or name" }).fill("nvda");
    await expect(page.getByRole("button", { name: "Clear search" })).toBeVisible();
    await expectNoSeriousViolations(page, testInfo, "markets-search");
  });

  test("no match state", async ({ page }, testInfo) => {
    await page.goto("/markets");
    await ready(page);
    await page.getByRole("searchbox", { name: "Search by symbol or name" }).fill("zzzz");
    await expect(page.getByRole("heading", { name: /No match/ })).toBeVisible();
    await expectNoSeriousViolations(page, testInfo, "markets-no-match");
  });

  test("sort menu open", async ({ page }, testInfo) => {
    await page.goto("/markets");
    await ready(page);
    await page.getByRole("button", { name: /^Sort:/ }).click();
    await expect(page.getByRole("menu")).toBeVisible();
    await expectNoSeriousViolations(page, testInfo, "markets-sort-open");
  });

  test("desktop with a row selected", async ({ page }, testInfo) => {
    test.skip(!isDesk(testInfo), "the split view is the desktop layout");
    await page.goto("/markets");
    await ready(page);
    const rows = page.getByRole("list", { name: "Stocks" }).getByRole("listitem");
    await rows.nth(2).locator("button[aria-pressed]:not([data-testid^='star-'])").click();
    await expect(page.getByTestId("price")).toContainText(/\$\d/, { timeout: 10_000 });
    await expectNoSeriousViolations(page, testInfo, "markets-selected");
  });
});

test.describe("dark theme", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  });

  test("/", async ({ page }, testInfo) => {
    await page.goto("/");
    await expect(page.getByTestId("ticker-AAPL").first()).toContainText(/\$\d/, {
      timeout: 10_000,
    });
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expectNoSeriousViolations(page, testInfo, "marketing-dark");
  });

  test("/markets", async ({ page }, testInfo) => {
    await page.goto("/markets");
    await ready(page);
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expectNoSeriousViolations(page, testInfo, "markets-dark");
  });

  test("/markets/AAPL", async ({ page }, testInfo) => {
    await page.goto("/markets/AAPL");
    await expect(page.getByTestId("price")).toContainText(/\$\d/, { timeout: 10_000 });
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expectNoSeriousViolations(page, testInfo, "stock-dark");
  });
});

test.describe("/markets/AAPL", () => {
  test("line chart", async ({ page }, testInfo) => {
    await page.goto("/markets/AAPL");
    await expect(page.getByTestId("price")).toContainText(/\$\d/, { timeout: 10_000 });
    await expect(page.getByRole("img", { name: /share price, today/ })).toBeVisible({
      timeout: 10_000,
    });
    await expectNoSeriousViolations(page, testInfo, "stock-line");
  });

  test("candle chart", async ({ page }, testInfo) => {
    await page.goto("/markets/AAPL");
    await expect(page.getByTestId("price")).toContainText(/\$\d/, { timeout: 10_000 });
    await page.getByRole("radio", { name: "Candles" }).click();
    await expect(page.getByTestId("candle").first()).toBeVisible({ timeout: 10_000 });
    await expectNoSeriousViolations(page, testInfo, "stock-candles");
  });

  test("1W selected", async ({ page }, testInfo) => {
    await page.goto("/markets/AAPL");
    await expect(page.getByTestId("price")).toContainText(/\$\d/, { timeout: 10_000 });
    await page.getByRole("tab", { name: "1W" }).click();
    await expect(page.getByRole("img", { name: /share price, past week/ })).toBeVisible({
      timeout: 10_000,
    });
    await expectNoSeriousViolations(page, testInfo, "stock-1w");
  });
});

test("/markets/ZZZZ not found", async ({ page }, testInfo) => {
  await page.goto("/markets/ZZZZ");
  await expect(page.getByRole("heading", { name: "We can't find “ZZZZ”" })).toBeVisible();
  await expectNoSeriousViolations(page, testInfo, "not-found");
});
